// The admin Photos screen (WS-AD-6, WS-PH-3, WS-PH-8, WS-PH-10). Called by admin.mjs after the Access sign-in has been checked,
// so nothing here runs for anyone who is not signed in. Plain pages and forms; no script is needed.
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, fromSite, bodyKind, readBody } from "./security.mjs";
import { addPhoto, replacePhoto, updatePhoto, movePhoto, deletePhoto, listAll, usage, servePhoto, MAX_PHOTO_BYTES } from "./photos.mjs";
import { knownSlots } from "./photo-slots.mjs";
import { photosPage, PHOTO_NOTICES } from "./photos-views.mjs";

const html = (body, status = 200) => new Response(layout({ title: "Photos", body, current: null, scripts: ["/api/admin/admin.js"] }),
  { status, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8" } });
const redirect = to => new Response(null, { status: 303, headers: { ...SECURITY_HEADERS, location: to } });
const fail = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8" } });

// The Photos screen; `error` shows a plain message above the page.
async function screen(env, { notice = "", error = "", status = 200 } = {}) {
  return html(photosPage({ slots: await knownSlots(env.DB), photos: await listAll(env.DB), usage: await usage(env.DB), notice, error }), status);
}

// Reads an upload form (multipart) of at most the photo limit plus a little; null when it is too big or not readable.
async function readUpload(request) {
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type !== "multipart/form-data") return null;
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_PHOTO_BYTES + 100_000) return "too_big";
  try { return await request.formData(); } catch { return null; }
}

// A readable message for a refused upload: the library's own plain messages, never raw errors.
const messageOf = e => (e?.name === "PhotoError" || e?.constructor?.name === "PhotoError") ? e.message : "Something went wrong saving that photo. Nothing was changed.";

// Handles /api/admin/photos...; returns null for any other path.
export async function handlePhotosAdmin(request, env, now, path, url) {
  if (path !== "/api/admin/photos" && !path.startsWith("/api/admin/photos/")) return null;
  const method = request.method;
  if (method === "GET") {
    if (path === "/api/admin/photos") return screen(env, { notice: PHOTO_NOTICES[url.searchParams.get("done")] ?? "" });
    if (path.startsWith("/api/admin/photos/file/")) {
      const res = await servePhoto(env, path.slice("/api/admin/photos/file/".length), SECURITY_HEADERS);
      const out = new Response(res.body, res); out.headers.set("cache-control", "private, max-age=3600"); return out;
    }
    return fail(404, "not_found");
  }
  if (method !== "POST") return fail(405, "method_not_allowed");
  if (!fromSite(request)) return fail(403, "forbidden");

  if (path === "/api/admin/photos/upload" || path === "/api/admin/photos/replace") {
    const form = await readUpload(request);
    if (form === "too_big") return screen(env, { error: "That photo is over 25 MB.", status: 413 });
    if (!form) return fail(403, "forbidden");
    const file = form.get("photo");
    if (!file || typeof file === "string") return screen(env, { error: "Choose a photo to upload.", status: 400 });
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (path.endsWith("/replace")) { await replacePhoto(env, String(form.get("id") ?? ""), bytes); return redirect("/api/admin/photos?done=replaced"); }
      const slot = String(form.get("slot") ?? "");
      if (!(await knownSlots(env.DB)).some(s => s.id === slot)) return screen(env, { error: "Choose where the photo goes.", status: 400 });
      await addPhoto(env, { bytes, slot, alt: String(form.get("alt") ?? ""), now });
      return redirect("/api/admin/photos?done=added");
    } catch (e) { return screen(env, { error: messageOf(e), status: e?.name === "PhotoError" ? 400 : 500 }); }
  }

  if (bodyKind(request) !== "form") return fail(403, "forbidden");
  const body = await readBody(request, "form", 5000);
  if (!body) return fail(400, "bad_request");
  const id = String(body.id ?? "");
  try {
    if (path === "/api/admin/photos/update") { await updatePhoto(env.DB, id, { alt: body.alt, focusX: body.focus_x, focusY: body.focus_y }); return redirect("/api/admin/photos?done=saved"); }
    if (path === "/api/admin/photos/move") { await movePhoto(env.DB, id, body.dir === "up" ? "up" : "down"); return redirect("/api/admin/photos?done=moved"); }
    if (path === "/api/admin/photos/delete") { await deletePhoto(env, id); return redirect("/api/admin/photos?done=deleted"); }
  } catch (e) { return screen(env, { error: messageOf(e), status: e?.name === "PhotoError" ? 400 : 500 }); }
  return fail(404, "not_found");
}
