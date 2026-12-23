// Cloudflare Worker entry for the RSVP service (WS-RS-1 to WS-RS-7, WS-RS-11, WS-RS-12, WS-SC-2, WS-SC-4).
// Bindings (see wrangler.toml): DB (D1) and the secret VISITOR_SALT (also keys the party cookie). Nothing is written to logs.
import { lookup, MAX_QUERY_LENGTH } from "./lookup.mjs";
import { layout } from "./layout.mjs";
import { INDEXABLE_ROBOTS, SECURITY_HEADERS, jsonResponse, redirectTo, fromSite, bodyKind, readBody, cookieFor, clearedCookie, partyFromCookie } from "./security.mjs";
import { loadParty, openStatus, readSubmission, checkSubmission, emailTaken, createParty, saveParty, deadlineSetting, contactLinesSetting } from "./rsvp.mjs";
import { deadlineLabel } from "./deadline.mjs";
import { notifySave } from "./email.mjs";
import * as views from "./rsvp-views.mjs";
import { handleAdmin } from "./admin.mjs";
import { servePhoto, serveCrest, serveCrestIcon, serveFrame, listSlot, listSlots, SLOT_RE } from "./photos.mjs";
import { loadDetails, toDays, isDetailsPath, detailsResponse } from "./details.mjs";
import { fillPhotos, slotsIn, hasMarkers } from "../photo-html.mjs";
import { HOME } from "../content/site.mjs";
import { loadGate, tryPasscode, guestCookie, guestAllowed, isOpenPath, safeNext, clearedGuestCookie } from "./gate.mjs";
import { unlockPage, signOutPage, WRONG, slowDown } from "./gate-views.mjs";

// A JSON response with the security headers.
const json = jsonResponse;
// An HTML page in the site's layout, with the security headers.
const page = (body, status = 200, extra = {}, title = "RSVP") => new Response(
  layout({ title, body, current: "/rsvp" }),
  { status, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", ...extra } });
// A 303 redirect with the security headers.
const redirect = redirectTo;
// Header object that sets one cookie.
const setCookie = value => ({ "set-cookie": value });

// A salted hash of the visitor's address, so the address itself is never stored.
async function visitorId(request, salt) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const data = new TextEncoder().encode(`${salt}|${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// POST /api/lookup (WS-RS-11). JSON in, JSON out; a plain form post (no scripts) gets the page instead.
async function lookupRoute(request, env, now) {
  const kind = bodyKind(request);
  const body = await readBody(request, kind);
  const asPage = kind === "form";
  const bad = () => asPage ? page(views.lookupStep({ error: "Please enter a guest’s full name or the party’s email address." }), 400) : json({ error: "bad_request" }, 400);
  if (!body || typeof body.query !== "string" || body.query.length > MAX_QUERY_LENGTH) return bad();

  const visitor = await visitorId(request, env.VISITOR_SALT);
  const result = await lookup(env.DB, { query: body.query, visitor, now });
  if (result.limited) {
    const extra = { "retry-after": String(result.retryAfter) };
    return asPage ? page(views.lookupSlowDown(result.retryAfter), 429, extra) : json({ error: "slow_down", retryAfter: result.retryAfter }, 429, extra);
  }
  if (!result.found) return asPage ? page(views.lookupNotFound()) : json({ found: false });
  // The party found here is the only party this visitor can read or change (WS-RS-7).
  const cookie = setCookie(await cookieFor(env.VISITOR_SALT, result.party.id, now));
  return asPage ? page(views.lookupFound(result.party.names), 200, cookie) : json({ found: true, party: result.party }, 200, cookie);
}

// Reads the party for this cookie; null when there is none (or the party was removed).
async function currentParty(request, env, now) {
  const id = await partyFromCookie(request, env.VISITOR_SALT, now);
  return id ? loadParty(env.DB, id) : null;
}

const blankGuest = () => ({ id: "", name: "", dietary: "", steak: "" });

// GET /api/rsvp: the summary for a signed-up party, the form for an earlier guest-list party that has not signed up, the closed message after the deadline.
async function rsvpRoute(request, env, now, { edit = false, justSaved = false, signedUp = false } = {}) {
  const party = await currentParty(request, env, now);
  if (!party) return redirect("/rsvp", setCookie(clearedCookie()));
  const { open, closedOn, contactLines } = await openStatus(env.DB, party, now);
  const days = toDays((await loadDetails(env.DB)).events);
  if (party.registered && !edit) return page(views.summary({ email: party.email, attending: party.attending, shuttle: party.shuttle, guests: party.guests, canEdit: open, closedOn, contactLines, justSaved, days, emailing: signedUp && Boolean(env.RESEND_API_KEY) }), 200, {}, "Your RSVP Response");
  if (!open) return party.registered ? redirect("/api/rsvp") : page(views.closedNoAnswer(closedOn, contactLines));
  return page(views.partyForm({ action: "/api/rsvp", email: party.email, attending: party.registered ? party.attending : "", shuttle: party.shuttle, guests: party.guests, days }));
}

// GET /api/rsvp/new: a blank sign-up form, or the closed message after the deadline.
async function newRoute(env, now) {
  const { open, closedOn, contactLines } = await openStatus(env.DB, null, now);
  return open ? page(views.partyForm({ action: "/api/rsvp/new", guests: [blankGuest()], days: toDays((await loadDetails(env.DB)).events) })) : page(views.closedNoAnswer(closedOn, contactLines));
}

// POST /api/rsvp (change the party in the cookie) and POST /api/rsvp/new (sign up a new party).
// A form post, or JSON {email, attending, shuttle, guests: [{id?, name, dietary, steak}]}. The "add" and "remove" buttons only redraw the form.
async function submitRoute(request, env, now, { isNew }, deps = {}) {
  const kind = bodyKind(request);
  const party = isNew ? null : await currentParty(request, env, now);
  if (!isNew && !party) return kind === "json" ? json({ error: "no_party" }, 401) : redirect("/rsvp", setCookie(clearedCookie()));
  const { open, closedOn, contactLines } = await openStatus(env.DB, party, now);
  if (!open) return kind === "json" ? json({ error: "closed" }, 403) : page(views.closedNoAnswer(closedOn, contactLines), 403);

  const action = isNew ? "/api/rsvp/new" : "/api/rsvp";
  const body = await readBody(request, kind);
  const days = kind === "json" ? [] : toDays((await loadDetails(env.DB)).events);
  const redraw = (sub, error, status) => page(views.partyForm({ days, action, attending: sub.attending, shuttle: sub.shuttle, email: party?.email ?? "", typedEmail: typeof sub.email === "string" ? sub.email.slice(0, 300) : "", guests: sub.guests.length ? sub.guests : [blankGuest()], error }), status);
  if (!body) return kind === "json" ? json({ error: "bad_request" }, 400) : redraw({ guests: party?.guests ?? [] }, "Something went wrong. Please try again.", 400);
  const sub = readSubmission(body, kind);
  if (sub.action) return redraw(sub, "", 200);
  const checked = checkSubmission(sub, party);
  let error = checked.error;
  if (!error && await emailTaken(env.DB, checked.email, party?.id ?? "")) error = "We could not use that email address. If you already registered, go back and find your party instead.";
  if (error) return kind === "json" ? json({ error: "invalid", message: error }, 400) : redraw(sub, error, 400);
  if (party) await saveParty(env.DB, party, checked, now);
  const id = party ? party.id : await createParty(env.DB, checked, now);
  // The confirmation and the couple's notice go out after the save and never undo it (WS-RS-9, WS-RS-13); on Cloudflare they run after the response.
  const mailing = notifySave(env, deps, { origin: new URL(request.url).origin, partyId: id, before: party, after: checked, now });
  if (deps.waitUntil) deps.waitUntil(mailing); else await mailing;
  const cookie = setCookie(await cookieFor(env.VISITOR_SALT, id, now));
  return kind === "json" ? json({ ok: true, party: { id } }, 200, cookie) : redirect(isNew ? "/api/rsvp?saved=new" : "/api/rsvp?saved=1", cookie);
}

// GET /api/site-settings (WS-PG-8, WS-PG-9): the contact lines and RSVP deadline the FAQs page shows. Public, read only, never cached.
async function siteSettingsRoute(request, env) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { allow: "GET" });
  const deadline = await deadlineSetting(env.DB);
  const label = `${deadlineLabel(deadline)}, ${deadline.slice(0, 4)}`;
  const vendors = (await loadDetails(env.DB)).vendors.length > 0; // the menu script adds the Vendors link only once one is saved (WS-PG-15)
  return json({ deadline: label, contactLines: await contactLinesSetting(env.DB), vendors }, 200, { "cache-control": "no-store" });
}

// GET /api/photos?slot=... and GET /api/photos/<name> (WS-PH-5, WS-PH-6): public and read only; the list is cached for a minute, a picture for good.
async function photoRoute(request, env, path, url) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { allow: "GET" });
  if (path === "/api/photos") {
    const slot = url.searchParams.get("slot") || "";
    if (!SLOT_RE.test(slot)) return json({ error: "bad_slot" }, 400);
    return json({ photos: await listSlot(env.DB, slot) }, 200, { "cache-control": "public, max-age=60" });
  }
  return servePhoto(env, path.slice("/api/photos/".length), SECURITY_HEADERS);
}

// Routes one request (admin pages go to admin.mjs, which checks the Access sign-in first): checks method, origin and body type, then calls the route for its path.
export async function handle(request, env, now = Math.floor(Date.now() / 1000), deps = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/admin" || path.startsWith("/api/admin/")) return handleAdmin(request, env, now, deps);
  if (path === "/api/site-settings") return siteSettingsRoute(request, env);
  if (path === "/api/photos" || path.startsWith("/api/photos/")) return photoRoute(request, env, path, url);
  if (path === "/api/frame") {   // the Schedule day border picture, behind the passcode (WS-PG-3)
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
    return serveFrame(env, SECURITY_HEADERS);
  }
  const posts = { "/api/lookup": lookupRoute, "/api/rsvp": null, "/api/rsvp/new": null, "/api/rsvp/forget": null };
  const gets = { "/api/rsvp": null, "/api/rsvp/edit": null, "/api/rsvp/new": null };
  if (!(path in posts) && !(path in gets)) return json({ error: "not_found" }, 404);
  const method = request.method;
  if (!((method === "POST" && path in posts) || (method === "GET" && path in gets))) {
    return json({ error: "method_not_allowed" }, 405, { allow: [path in gets ? "GET" : null, path in posts ? "POST" : null].filter(Boolean).join(", ") });
  }
  if (!env.VISITOR_SALT) return json({ error: "unavailable" }, 503);

  if (method === "GET" && path === "/api/rsvp/new") return newRoute(env, now);
  if (method === "GET") return rsvpRoute(request, env, now, { edit: path === "/api/rsvp/edit", justSaved: path === "/api/rsvp" && ["1", "new"].includes(url.searchParams.get("saved")), signedUp: path === "/api/rsvp" && url.searchParams.get("saved") === "new" });
  if (!fromSite(request) || !bodyKindOrEmptyForm(request, path)) return json({ error: "forbidden" }, 403);
  if (path === "/api/rsvp/forget") return redirect("/rsvp", setCookie(clearedCookie()));
  if (path === "/api/lookup") return lookupRoute(request, env, now);
  return submitRoute(request, env, now, { isNew: path === "/api/rsvp/new" }, deps);
}

// Every POST needs JSON or a form body; the "forget" button posts an empty form, which is fine.
const bodyKindOrEmptyForm = (request, path) => bodyKind(request) !== null || (path === "/api/rsvp/forget" && !request.headers.get("content-type"));

// ---- The guest passcode gate (WS-GT-1 to WS-GT-8): every address on the site goes through here. ----
// A page in the bare layout (no site menu: nothing else is open to a visitor without the passcode).
// `indexable` is true only for the passcode page itself at "/" once a passcode is set (WS-INV-8): then search engines may list it.
const gatePage = (body, status = 200, extra = {}, indexable = false) => new Response(
  layout({ title: "Welcome", body, bare: true, indexable }), { status, headers: { ...SECURITY_HEADERS, ...(indexable ? { "x-robots-tag": INDEXABLE_ROBOTS } : {}), "content-type": "text/html; charset=utf-8", ...extra } });

// The alt text of the uploaded crest, or "" when there is none or it cannot be read (the page then looks as it did before).
async function crestAlt(db) {
  try { return (await listSlot(db, "crest"))[0]?.alt ?? ""; } catch { return ""; }
}

// POST /api/unlock: a right passcode sets the guest cookie and goes on to the page asked for.
async function unlockRoute(request, env, now) {
  const kind = bodyKind(request);
  const body = await readBody(request, kind, 2000);
  const asPage = kind === "form";
  const gate = await loadGate(env.DB);
  if (!gate.set) return asPage ? gatePage(unlockPage({ closed: true }), 503) : json({ error: "not_open_yet" }, 503);
  const next = safeNext(body?.next);
  if (!body || typeof body.passcode !== "string") return asPage ? gatePage(unlockPage({ error: WRONG, next, crest: await crestAlt(env.DB) }), 400) : json({ error: "bad_request" }, 400);
  const res = await tryPasscode(env.DB, gate, { typed: body.passcode, visitor: await visitorId(request, env.VISITOR_SALT), now });
  if (res.limited) {
    const extra = { "retry-after": String(res.retryAfter) };
    return asPage ? gatePage(unlockPage({ error: slowDown(res.retryAfter), next, crest: await crestAlt(env.DB) }), 429, extra) : json({ error: "slow_down", retryAfter: res.retryAfter }, 429, extra);
  }
  if (!res.ok) return asPage ? gatePage(unlockPage({ error: WRONG, next, crest: await crestAlt(env.DB) }), 401) : json({ error: "wrong_passcode" }, 401);
  const cookie = setCookie(await guestCookie(env.VISITOR_SALT, gate.version, now));
  return asPage ? redirect(next, cookie) : json({ ok: true }, 200, cookie);
}

// The whole site's front door (WS-GT-1): the unlock page and its files are open, the admin has its own Access sign-in,
// and everything else (pages, photos, RSVP and settings routes) needs the guest cookie from the passcode. A visitor without it
// gets the passcode page (or 401 for a script request); before a passcode is saved nobody gets in (WS-GT-3).
// `deps.origin(request)` fetches the static page or file; the default is the Worker's own static assets (the ASSETS binding, WS-INV-2),
// so the pages are reachable only through this gate. Without that binding nothing is served (503).
export async function handleSite(request, env, now = Math.floor(Date.now() / 1000), deps = {}) {
  // Every page the Worker answers, rendered or static, gets the header crest filled in (WS-LK-3); other responses pass through untouched.
  return withPhotos(await routeSite(request, env, now, deps), env);
}

// Routes one request (the body of handleSite, before the photo markers are filled).
async function routeSite(request, env, now, deps) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const origin = deps.origin ?? (env.ASSETS ? r => env.ASSETS.fetch(r) : async () => json({ error: "unavailable" }, 503));
  if (path === "/api/admin" || path.startsWith("/api/admin/")) return handleAdmin(request, env, now, deps);
  if (!env.VISITOR_SALT || !env.DB) return json({ error: "unavailable" }, 503);

  if (path === "/api/unlock") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
    if (!fromSite(request) || bodyKind(request) === null) return json({ error: "forbidden" }, 403);
    return unlockRoute(request, env, now);
  }
  if (path === "/sign-out") {   // WS-GT-9: open to everyone, so a signed-out visitor sees it too
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
    // A signed-in guest gets the normal header (crest and menu); anyone else the crest without the menu, since every link would lead to the passcode page.
    const gate = await loadGate(env.DB);
    if (gate.set && await guestAllowed(request, env.VISITOR_SALT, gate.version, now))
      return new Response(layout({ title: "Sign out", body: signOutPage() }), { status: 200, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    return gatePage(signOutPage({ crest: await crestAlt(env.DB) }), 200, { "cache-control": "no-store" });
  }
  if (path === "/api/sign-out") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
    if (!fromSite(request)) return json({ error: "forbidden" }, 403);
    const headers = new Headers({ ...SECURITY_HEADERS, location: "/" });
    headers.append("set-cookie", clearedGuestCookie());
    headers.append("set-cookie", clearedCookie());
    return new Response(null, { status: 303, headers });
  }
  if (path === "/api/crest") {   // the one picture open without the passcode (WS-PH-11)
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
    return serveCrest(env, SECURITY_HEADERS);
  }
  if (path === "/api/crest-icon") {   // the crest as a small square icon, open like the crest itself
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
    return serveCrestIcon(env, SECURITY_HEADERS, url.searchParams.get("solid") === "1");
  }
  const open = isOpenPath(path);
  const gate = await loadGate(env.DB);
  if (path === "/unlock") {
    if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
    if (gate.set && await guestAllowed(request, env.VISITOR_SALT, gate.version, now)) return redirect(safeNext(url.searchParams.get("next")));
    return gatePage(unlockPage({ closed: !gate.set, next: safeNext(url.searchParams.get("next")), crest: await crestAlt(env.DB) }), gate.set ? 200 : 503);
  }
  if (!open && !(gate.set && await guestAllowed(request, env.VISITOR_SALT, gate.version, now))) {
    if (path.startsWith("/api/") || (request.method !== "GET" && request.method !== "HEAD")) return json({ error: "passcode_required" }, 401);
    // The front address shows the passcode page itself (no redirect), so a search engine lists "/" and not "/unlock" (WS-INV-8).
    if (path === "/" && !url.search && gate.set) return gatePage(unlockPage({ next: "/", crest: await crestAlt(env.DB) }), 200, {}, true);
    return redirect(`/unlock?next=${encodeURIComponent(safeNext(path + url.search))}`);
  }
  if (path.startsWith("/api/")) return handle(request, env, now, deps);
  if (isDetailsPath(path)) return withPhotos(await detailsResponse(env.DB, path, request.method), env);
  return withSecurityHeaders(await withPhotos(await origin(request), env));
}

// A page that asks for photos (markers from site/photo-html.mjs) gets them filled in from the saved list, so they show at once and without
// scripts (WS-PH-6). If the list cannot be read the slots stay plain white (WS-LK-6). Anything else is returned untouched.
async function withPhotos(res, env) {
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const html = await res.clone().text();
  if (!hasMarkers(html)) return res;
  let lists = {};
  try { lists = await listSlots(env.DB, slotsIn(html)); } catch { /* plain white */ }
  const out = new Response(fillPhotos(html, lists, HOME.names), res);
  out.headers.delete("content-length"); out.headers.delete("etag");
  if (!/no-store/.test(res.headers.get("cache-control") || "")) out.headers.set("cache-control", "no-cache");
  return out;
}

// A static file's response with the site's security headers added where the file did not set its own (WS-SC-2).
function withSecurityHeaders(res) {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (k !== "cache-control" && !out.headers.has(k)) out.headers.set(k, v);
  return out;
}

// The Cloudflare Worker entry point.
export default { fetch: (request, env, ctx) => handleSite(request, env, undefined, { waitUntil: p => ctx.waitUntil(p) }) };
