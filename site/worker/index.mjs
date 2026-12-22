// Cloudflare Worker entry for the RSVP service (WS-RS-1 to WS-RS-7, WS-RS-11, WS-RS-12, WS-SC-2, WS-SC-4).
// Bindings (see wrangler.toml): DB (D1) and the secret VISITOR_SALT (also keys the party cookie). Nothing is written to logs.
import { lookup, MAX_NAME_LENGTH } from "./lookup.mjs";
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, fromSite, bodyKind, readBody, cookieFor, clearedCookie, partyFromCookie } from "./security.mjs";
import { loadParty, openStatus, checkAnswers, saveResponse, deadlineSetting, contactLinesSetting } from "./rsvp.mjs";
import { deadlineLabel } from "./deadline.mjs";
import * as views from "./rsvp-views.mjs";
import { handleAdmin } from "./admin.mjs";
import { servePhoto, listSlot, SLOT_RE } from "./photos.mjs";

const jsonHeaders = { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8" };
// A JSON response with the security headers.
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...jsonHeaders, ...extra } });
// An HTML page in the site's layout, with the security headers.
const page = (body, status = 200, extra = {}, title = "RSVP") => new Response(
  layout({ title, body, current: "/rsvp", scripts: ["/rsvp.js"] }),
  { status, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", ...extra } });
// A 303 redirect with the security headers.
const redirect = (to, extra = {}) => new Response(null, { status: 303, headers: { ...SECURITY_HEADERS, location: to, ...extra } });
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
  const bad = () => asPage ? page(views.lookupStep({ error: "Please enter the first and last name of one member of your party." }), 400) : json({ error: "bad_request" }, 400);
  if (!body || typeof body.name !== "string" || body.name.length > MAX_NAME_LENGTH) return bad();

  const visitor = await visitorId(request, env.VISITOR_SALT);
  const result = await lookup(env.DB, { name: body.name, visitor, now });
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

// GET /api/rsvp: the summary for an answered party, the form for a new one, the closed message after the deadline.
async function rsvpRoute(request, env, now, { edit = false, justSaved = false } = {}) {
  const party = await currentParty(request, env, now);
  if (!party) return redirect("/rsvp", setCookie(clearedCookie()));
  const { open, closedOn, contactLines } = await openStatus(env.DB, party, now);
  if (party.answered && !edit) return page(views.summary({ guests: party.guests, answers: party.answers, dietary: party.dietary, canEdit: open, closedOn, contactLines, justSaved }), 200, {}, "Your RSVP Response");
  if (!open) return party.answered ? redirect("/api/rsvp") : page(views.closedNoAnswer(closedOn, contactLines));
  return page(views.answerForm({ guests: party.guests, answers: party.answers, dietary: party.dietary }));
}

// POST /api/rsvp: save the answers (a form post, or JSON {answers: {"<guestId>": true|false}, dietary}).
async function submitRoute(request, env, now) {
  const kind = bodyKind(request);
  const party = await currentParty(request, env, now);
  if (!party) return kind === "json" ? json({ error: "no_party" }, 401) : redirect("/rsvp", setCookie(clearedCookie()));
  const { open, closedOn, contactLines } = await openStatus(env.DB, party, now);
  if (!open) return kind === "json" ? json({ error: "closed" }, 403) : page(views.closedNoAnswer(closedOn, contactLines), 403);

  const body = await readBody(request, kind);
  if (!body) return kind === "json" ? json({ error: "bad_request" }, 400) : page(views.answerForm({ guests: party.guests, answers: party.answers, dietary: party.dietary, error: "Something went wrong. Please try again." }), 400);
  const picked = kind === "json" ? body.answers : Object.fromEntries(party.guests.map(g => [g.id, body[`g${g.id}`] === "yes" ? true : body[`g${g.id}`] === "no" ? false : undefined]));
  const checked = checkAnswers(party, picked, body.dietary);
  if (checked.error) return kind === "json" ? json({ error: "invalid", message: checked.error }, 400)
    : page(views.answerForm({ guests: party.guests, answers: checked.answers, dietary: typeof body.dietary === "string" ? body.dietary.slice(0, 2000) : "", error: checked.error }), 400);
  await saveResponse(env.DB, party, checked.answers, checked.dietary, now);
  return kind === "json" ? json({ ok: true }) : redirect("/api/rsvp?saved=1");
}

// GET /api/site-settings (WS-PG-8, WS-PG-9): the contact lines and RSVP deadline the FAQs page shows. Public, read only, never cached.
async function siteSettingsRoute(request, env) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { allow: "GET" });
  const deadline = await deadlineSetting(env.DB);
  const label = `${deadlineLabel(deadline)}, ${deadline.slice(0, 4)}`;
  return json({ deadline: label, contactLines: await contactLinesSetting(env.DB) }, 200, { "cache-control": "no-store" });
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
  const posts = { "/api/lookup": lookupRoute, "/api/rsvp": submitRoute, "/api/rsvp/forget": null };
  const gets = { "/api/rsvp": null, "/api/rsvp/edit": null };
  if (!(path in posts) && !(path in gets)) return json({ error: "not_found" }, 404);
  const method = request.method;
  if (!((method === "POST" && path in posts) || (method === "GET" && path in gets))) {
    return json({ error: "method_not_allowed" }, 405, { allow: [path in gets ? "GET" : null, path in posts ? "POST" : null].filter(Boolean).join(", ") });
  }
  if (!env.VISITOR_SALT) return json({ error: "unavailable" }, 503);

  if (method === "GET") return rsvpRoute(request, env, now, { edit: path === "/api/rsvp/edit", justSaved: path === "/api/rsvp" && url.searchParams.get("saved") === "1" });
  if (!fromSite(request) || !bodyKindOrEmptyForm(request, path)) return json({ error: "forbidden" }, 403);
  if (path === "/api/rsvp/forget") return redirect("/rsvp", setCookie(clearedCookie()));
  return posts[path](request, env, now);
}

// Every POST needs JSON or a form body; the "forget" button posts an empty form, which is fine.
const bodyKindOrEmptyForm = (request, path) => bodyKind(request) !== null || (path === "/api/rsvp/forget" && !request.headers.get("content-type"));

// The Cloudflare Worker entry point.
export default { fetch: (request, env) => handle(request, env) };
