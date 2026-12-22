// The admin service under /api/admin (WS-AD-1, WS-AD-2, WS-SC-1, WS-SC-3, WS-SC-4). Every request is checked for a valid
// Cloudflare Access token first; nothing is read or changed without one.
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, fromSite, bodyKind, readBody } from "./security.mjs";
import { verifyAccess, accessConfigured } from "./access.mjs";
import { parseParty, parseImport, listParties, addParty, addParties, updateParty, deleteParty, guestsCsv } from "./guests.mjs";
import * as views from "./admin-views.mjs";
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

// Handles one /api/admin request. Returns a Response. `deps` lets tests supply the Access signing keys.
export async function handleAdmin(request, env, now, deps = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  if (!accessConfigured(env)) return fail(503, "admin_not_set_up");
  const who = await verifyAccess(request, env, now, deps);
  if (!who) return fail(401, "sign_in_required");

  const method = request.method;
  if (method === "GET") {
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
  return fail(404, "not_found");
}
