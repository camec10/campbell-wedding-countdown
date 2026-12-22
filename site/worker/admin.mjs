// The admin service under /api/admin (WS-AD-1, WS-AD-2, WS-SC-1, WS-SC-3, WS-SC-4). Every request is checked for a valid
// Cloudflare Access token first; nothing is read or changed without one.
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, fromSite, bodyKind, readBody } from "./security.mjs";
import { verifyAccess, accessConfigured } from "./access.mjs";
import { parseParty, parseImport, listParties, addParty, addParties, updateParty, deleteParty, guestsCsv } from "./guests.mjs";
import { loadOverview, nudgeWindow, responsesCsv, reopenParty, loadSettings, saveSettings } from "./responses.mjs";
import { deadlineLabel } from "./deadline.mjs";
import * as views from "./admin-views.mjs";
import { loadGate, savePasscode } from "./gate.mjs";
import { passcodePage } from "./gate-views.mjs";
import { loadDetails, saveSection, cleanSection, rowsFromForm, importDetails, FIELDS } from "./details.mjs";
import { detailsPage } from "./details-views.mjs";
import { ADMIN_JS } from "./admin-script.mjs";

const BODY_MAX = 110000;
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

// The Guests screen with the current list; `error` (and the typed draft) are shown when an action failed.
async function guestsScreen(env, { notice = "", error = "", draft = {}, status = 200 } = {}) {
  return page(views.guestsPage({ parties: await listParties(env.DB), notice, error, draft }), status, "Guests");
}

// The Responses screen for the current moment.
async function responsesScreen(env, now, { filter = "", notice = "", error = "", status = 200 } = {}) {
  const { deadline } = await loadSettings(env.DB);
  return page(views.responsesPage({ overview: await loadOverview(env.DB), nudge: nudgeWindow(now, deadline), deadlineLabel: deadlineLabel(deadline), filter, notice, error }), status, "Responses");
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

// The Site details screen (WS-AD-6).
async function detailsScreen(env, opts = {}) {
  return page(detailsPage({ lists: await loadDetails(env.DB), ...opts }), opts.status ?? 200, "Site details");
}

// Handles one /api/admin request. Returns a Response. `deps` lets tests supply the Access signing keys.
export async function handleAdmin(request, env, now, deps = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!accessConfigured(env)) return fail(503, "admin_not_set_up");
  const who = await verifyAccess(request, env, now, deps);
  if (!who) return fail(401, "sign_in_required");

  const method = request.method;
  if (method === "GET") {
    if (path === "/api/admin/responses") return responsesScreen(env, now, { filter: url.searchParams.get("filter") === "noreply" ? "noreply" : "", notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/responses.csv") return file(responsesCsv((await loadOverview(env.DB)).parties), "text/csv; charset=utf-8", { "content-disposition": 'attachment; filename="responses.csv"' });
    if (path === "/api/admin/settings") return settingsScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/details") return detailsScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/passcode") return passcodeScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin") return redirect("/api/admin/guests");
    if (path === "/api/admin/admin.js") return file(ADMIN_JS, "text/javascript; charset=utf-8");
    if (path === "/api/admin/guests") return guestsScreen(env, { notice: views.NOTICES[url.searchParams.get("done")] ?? "" });
    if (path === "/api/admin/guests/import") return page(views.importPage(), 200, "Import guests");
    if (path === "/api/admin/guests.csv") return file(guestsCsv(await listParties(env.DB)), "text/csv; charset=utf-8", { "content-disposition": 'attachment; filename="guests.csv"' });
    return fail(404, "not_found");
  }
  if (method !== "POST") return fail(405, "method_not_allowed", { allow: "GET, POST" });
  if (!fromSite(request) || bodyKind(request) !== "form") return fail(403, "forbidden");
  const body = await readBody(request, "form", BODY_MAX);
  if (!body) return fail(400, "bad_request");

  if (path === "/api/admin/guests/add") {
    const parsed = parseParty(body.names, body.note);
    const res = parsed.error ? parsed : await addParty(env.DB, parsed, now);
    return res.error ? guestsScreen(env, { error: res.error, draft: { names: String(body.names ?? ""), note: String(body.note ?? "") }, status: 400 }) : redirect("/api/admin/guests?done=added");
  }
  if (path === "/api/admin/guests/update") {
    const parsed = parseParty(body.names, body.note);
    const res = parsed.error ? parsed : await updateParty(env.DB, String(body.id ?? ""), parsed);
    return res.error ? guestsScreen(env, { error: res.error, status: 400 }) : redirect("/api/admin/guests?done=saved");
  }
  if (path === "/api/admin/guests/delete") {
    await deleteParty(env.DB, String(body.id ?? ""));
    return redirect("/api/admin/guests?done=deleted");
  }
  if (path === "/api/admin/guests/import/preview" || path === "/api/admin/guests/import/confirm") {
    const text = String(body.rows ?? "");
    const parsed = parseImport(text);
    if (parsed.error) return page(views.importPage({ text, error: parsed.error }), 400, "Import guests");
    if (path.endsWith("preview")) return page(views.importPreview({ text, rows: parsed.rows }), 200, "Import guests");
    if (!parsed.rows.length || parsed.rows.some(r => r.error)) return page(views.importPreview({ text, rows: parsed.rows, error: "Fix the rows marked in the list first. Nothing was added." }), 400, "Import guests");
    const res = await addParties(env.DB, parsed.rows, now);
    return res.error ? page(views.importPreview({ text, rows: parsed.rows, error: `${res.error} Nothing was added.` }), 400, "Import guests") : redirect("/api/admin/guests?done=imported");
  }
  if (path === "/api/admin/responses/reopen") {
    const days = /^\d{1,3}$/.test(String(body.days ?? "").trim()) ? Number(body.days) : NaN;
    const res = await reopenParty(env.DB, String(body.id ?? ""), days, now);
    return res.error ? responsesScreen(env, now, { error: res.error, status: 400 }) : redirect(`/api/admin/responses?done=${days ? "reopened" : "closed"}`);
  }
  if (path === "/api/admin/settings") {
    const res = await saveSettings(env.DB, { deadline: String(body.deadline ?? ""), contact: body.contact });
    return res.error ? settingsScreen(env, { error: res.error, typed: body, status: 400 }) : redirect("/api/admin/settings?done=settings");
  }
  if (path === "/api/admin/details/import") {
    const res = await importDetails(env.DB, String(body.json ?? ""));
    return res.error ? detailsScreen(env, { error: res.error, importText: String(body.json ?? ""), status: 400 }) : redirect("/api/admin/details?done=imported_details");
  }
  const section = /^\/api\/admin\/details\/([a-z]+)$/.exec(path)?.[1];
  if (section && FIELDS[section]) {
    const rows = rowsFromForm(section, body);
    const res = cleanSection(section, rows);
    if (res.error) return detailsScreen(env, { error: res.error, typed: { section, rows: rows.filter(r => Object.values(r).some(v => String(v).trim())) }, status: 400 });
    await saveSection(env.DB, section, res.list);
    return redirect("/api/admin/details?done=details");
  }
  if (path === "/api/admin/passcode") {
    const res = await savePasscode(env.DB, body.passcode, now);
    return res.error ? passcodeScreen(env, { error: res.error, status: 400 }) : redirect("/api/admin/passcode?done=passcode");
  }
  return fail(404, "not_found");
}
