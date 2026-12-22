// The admin service under /api/admin (WS-AD-1 to WS-AD-5, WS-SC-1, WS-SC-3, WS-SC-4). Every request is checked for a valid
// Cloudflare Access token first; nothing is read or changed without one.
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, fromSite, bodyKind, readBody } from "./security.mjs";
import { verifyAccess, accessConfigured } from "./access.mjs";
import { loadOverview, partiesCsv, reopenParty, deleteParty, loadSettings, saveSettings } from "./responses.mjs";
import * as views from "./admin-views.mjs";
import { loadGate, savePasscode } from "./gate.mjs";
import { passcodePage } from "./gate-views.mjs";
import { loadDetails, saveSection, cleanSection, rowsFromForm, importDetails, isBlankRow, SECTIONS } from "./details.mjs";
import { detailsPage, promptPage, previewPage } from "./details-views.mjs";
import { buildPrompt, parsePayload, diffSections, SECTION_TITLES } from "./mass-update.mjs";
import { ADMIN_JS } from "./admin-script.mjs";
import { handlePhotosAdmin } from "./photos-admin.mjs";
import { loadWording, cleanEmailSettings, saveEmailSettings, confirmationEmail, emailContext, deliver, SUBJECTS } from "./email.mjs";
import { emailsPage } from "./email-views.mjs";
import { loadParty } from "./rsvp.mjs";
import { loadStyle, saveStyle, clearStyle, choicesFromForm, choicesFromQuery, previewQuery, styleCss, KINDS } from "./style.mjs";
import { stylePage } from "./style-views.mjs";

const BODY_MAX = 20000;
// The Site details forms are bigger (up to 60 events, or a pasted reply of 100,000 characters (WS-AD-9), which can grow to three times that once form-encoded; WS-AD-7).
const DETAILS_BODY_MAX = 350000;
// An HTML page in the site's layout with the security headers (admin pages are never cached).
const page = (body, status = 200, title = "Admin") => new Response(
  layout({ title, body, current: null, scripts: ["/api/admin/admin.js"] }),
  { status, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8" } });
// A plain-text or file response with the security headers.
const file = (text, type, extra = {}) => new Response(text, { status: 200, headers: { ...SECURITY_HEADERS, "content-type": type, ...extra } });
// A JSON error with the security headers.
const fail = (status, error, extra = {}) => new Response(JSON.stringify({ error }), { status, headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", ...extra } });
// A 303 redirect with the security headers.
const redirect = to => new Response(null, { status: 303, headers: { ...SECURITY_HEADERS, location: to } });

// The Parties screen for the current moment.
async function partiesScreen(env, { notice = "", error = "", status = 200 } = {}) {
  return page(views.partiesPage({ overview: await loadOverview(env.DB), notice, error }), status, "Parties");
}
// The Settings screen with the saved values (or the values just typed, when they were refused).
async function settingsScreen(env, { notice = "", error = "", typed = null, status = 200 } = {}) {
  const saved = await loadSettings(env.DB);
  return page(views.settingsPage({ deadline: typed?.deadline ?? saved.deadline, contactLines: typed ? String(typed.contact ?? "").split(/\r\n|\r|\n/) : saved.contactLines, notice, error }), status, "Settings");
}

// The Passcode screen (WS-GT-6).
async function passcodeScreen(env, { notice = "", error = "", status = 200 } = {}) {
  return page(passcodePage({ gate: await loadGate(env.DB), bar: views.bar("passcode"), notice, error }), status, "Passcode");
}

// The Site details screen (WS-AD-7).
async function detailsScreen(env, opts = {}) {
  return page(detailsPage({ lists: await loadDetails(env.DB), ...opts }), opts.status ?? 200, "Site details");
}

// The sample guests of the preview and the test email (made up).
const SAMPLE_GUESTS = [{ name: "Alex Sample", steak: "medium-rare", dietary: "" }, { name: "Sam Sample", steak: "none", dietary: "Vegetarian" }];
// The Style screen (WS-AD-11): the saved choices, or the typed ones shown as a preview that is not saved yet.
async function styleScreen(env, { choices = null, unsaved = false, notice = "", error = "", status = 200 } = {}) {
  const shown = choices ?? await loadStyle(env.DB);
  return page(stylePage({ choices: shown, previewHref: `/api/admin/style/preview.css?${previewQuery(shown)}`, unsaved, notice, error }), status, "Style");
}

// The Emails screen (WS-AD-10): the saved settings (or the values just typed, when they were refused) and a preview of the confirmation.
async function emailsScreen(env, origin, { notice = "", error = "", typed = null, status = 200 } = {}) {
  const cfg = await loadWording(env.DB);
  const wording = typed ? Object.fromEntries(Object.keys(cfg.wording).map(k => [k, String(typed[k] ?? "").trim() || cfg.wording[k]])) : cfg.wording;
  const mail = confirmationEmail({ guests: SAMPLE_GUESTS, wording, ctx: await emailContext(env.DB, origin), isNew: true });
  return page(emailsPage({ cfg, preview: mail, sending: Boolean(env.RESEND_API_KEY), notice, error, typed }), status, "Emails");
}

// Handles one /api/admin request. Returns a Response. `deps` lets tests supply the Access signing keys.
export async function handleAdmin(request, env, now, deps = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!accessConfigured(env)) return fail(503, "admin_not_set_up");
  const who = await verifyAccess(request, env, now, deps);
  if (!who) return fail(401, "sign_in_required");

  const photoRes = await handlePhotosAdmin(request, env, now, path, url);
  if (photoRes) return photoRes;
  const method = request.method;
  if (method === "GET") {
    if (path === "/api/admin/parties") return partiesScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/parties.csv") return file(partiesCsv((await loadOverview(env.DB)).parties), "text/csv; charset=utf-8", { "content-disposition": 'attachment; filename="parties.csv"' });
    if (path === "/api/admin/settings") return settingsScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/details/prompt") return page(promptPage({ prompt: buildPrompt(await loadDetails(env.DB), SECTIONS) }), 200, "Mass update prompt");
    if (path === "/api/admin/details") return detailsScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/passcode") return passcodeScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/emails") return emailsScreen(env, url.origin, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/style") return styleScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/style/preview.css") return file(styleCss(choicesFromQuery(url.searchParams), { preview: true }), "text/css; charset=utf-8");
    if (path === "/api/admin") return redirect("/api/admin/parties");
    if (path === "/api/admin/admin.js") return file(ADMIN_JS, "text/javascript; charset=utf-8");
    return fail(404, "not_found");
  }
  if (method !== "POST") return fail(405, "method_not_allowed", { allow: "GET, POST" });
  if (!fromSite(request) || bodyKind(request) !== "form") return fail(403, "forbidden");
  const body = await readBody(request, "form", path.startsWith("/api/admin/details/") ? DETAILS_BODY_MAX : BODY_MAX);
  if (!body) return fail(400, "bad_request");

  if (path === "/api/admin/parties/delete") {
    await deleteParty(env.DB, String(body.id ?? ""));
    return redirect("/api/admin/parties?done=deleted");
  }
  if (path === "/api/admin/parties/reopen") {
    const days = /^\d{1,3}$/.test(String(body.days ?? "").trim()) ? Number(body.days) : NaN;
    const res = await reopenParty(env.DB, String(body.id ?? ""), days, now);
    return res.error ? partiesScreen(env, { error: res.error, status: 400 }) : redirect(`/api/admin/parties?done=${days ? "reopened" : "closed"}`);
  }
  if (path === "/api/admin/style") {
    // One form, three buttons: Show preview and "Back to standard" for one kind change nothing saved; Save keeps the choices.
    const res = choicesFromForm(body);
    if (res.error) return styleScreen(env, { error: res.error, status: 400 });
    const action = String(body.do ?? "save");
    const one = KINDS.find(k => action === `reset-${k.key}`);
    if (one) {
      res.choices[one.key] = { ...one.def };
      return styleScreen(env, { choices: res.choices, unsaved: true, notice: `${one.label} is back to the standard look here. Tap Save to keep it.` });
    }
    if (action === "preview") return styleScreen(env, { choices: res.choices, unsaved: true });
    await saveStyle(env.DB, res.choices);
    return redirect("/api/admin/style?done=style");
  }
  if (path === "/api/admin/style/reset") {
    await clearStyle(env.DB);
    return redirect("/api/admin/style?done=style_reset");
  }
  if (path === "/api/admin/emails") {
    const res = cleanEmailSettings(body);
    if (res.error) return emailsScreen(env, url.origin, { error: res.error, typed: body, status: 400 });
    await saveEmailSettings(env.DB, res.rows);
    return redirect("/api/admin/emails?done=emails");
  }
  if (path === "/api/admin/emails/test") {
    // One sample confirmation, to the signed-in admin's own address only (WS-RS-15).
    if (!env.RESEND_API_KEY && !deps.sendEmail) return emailsScreen(env, url.origin, { error: "Sending is not switched on yet.", status: 400 });
    const cfg = await loadWording(env.DB);
    const mail = confirmationEmail({ guests: SAMPLE_GUESTS, wording: cfg.wording, ctx: await emailContext(env.DB, url.origin), isNew: true });
    const res = await deliver(env, deps, { kind: "test", to: who.email, ...mail, subject: SUBJECTS.test, replyTo: cfg.replyTo, now });
    return redirect(`/api/admin/emails?done=${res === "sent" ? "test_sent" : res === "failed" ? "test_failed" : "test_limit"}`);
  }
  if (path === "/api/admin/parties/resend") {
    // The admin's own resend of a party's confirmation, after a failure (WS-RS-16).
    const party = await loadParty(env.DB, String(body.id ?? ""));
    if (!party || !party.registered || (!env.RESEND_API_KEY && !deps.sendEmail)) return partiesScreen(env, { error: "That confirmation could not be sent.", status: 400 });
    const cfg = await loadWording(env.DB);
    const mail = confirmationEmail({ guests: party.guests, wording: cfg.wording, ctx: await emailContext(env.DB, url.origin), isNew: false });
    const res = await deliver(env, deps, { kind: "party", partyId: party.id, to: party.email, ...mail, replyTo: cfg.replyTo, now, force: true });
    return redirect(`/api/admin/parties?done=${res === "sent" ? "resent" : "resend_failed"}`);
  }
  if (path === "/api/admin/settings") {
    const res = await saveSettings(env.DB, { deadline: String(body.deadline ?? ""), contact: body.contact });
    return res.error ? settingsScreen(env, { error: res.error, typed: body, status: 400 }) : redirect("/api/admin/settings?done=settings");
  }
  if (path === "/api/admin/details/import/preview") {
    const text = String(body.json ?? "");
    const saved = await loadDetails(env.DB), parsed = parsePayload(text, SECTIONS, saved);
    if (parsed.error) return detailsScreen(env, { error: parsed.error, importText: text, status: 400 });
    return page(previewPage({ diffs: diffSections(saved, parsed.sections), json: JSON.stringify(parsed.sections), titles: SECTION_TITLES }), 200, "Check the changes");
  }
  if (path === "/api/admin/details/import") {
    const res = await importDetails(env.DB, String(body.json ?? ""));
    return res.error ? detailsScreen(env, { error: res.error, importText: String(body.json ?? ""), status: 400 }) : redirect("/api/admin/details?done=imported_details");
  }
  const section = /^\/api\/admin\/details\/([a-z]+)$/.exec(path)?.[1];
  if (section && SECTIONS.includes(section)) {
    const rows = rowsFromForm(section, body);
    const typedRows = rows.filter(r => !isBlankRow(section, r));
    const extra = /^\d{1,2}$/.test(String(body.extra ?? "")) ? Number(body.extra) : 0;
    // "Add row" saves nothing: it shows the typed rows again with one more blank row.
    if (body.add) return detailsScreen(env, { typed: { section, rows: typedRows, extra: extra + 1 } });
    const res = cleanSection(section, rows);
    if (res.error) return detailsScreen(env, { error: res.error, typed: { section, rows: typedRows, extra }, status: 400 });
    await saveSection(env.DB, section, res.list);
    return redirect("/api/admin/details?done=details");
  }
  if (path === "/api/admin/passcode") {
    const res = await savePasscode(env.DB, body.passcode, now);
    return res.error ? passcodeScreen(env, { error: res.error, status: 400 }) : redirect("/api/admin/passcode?done=passcode");
  }
  return fail(404, "not_found");
}
