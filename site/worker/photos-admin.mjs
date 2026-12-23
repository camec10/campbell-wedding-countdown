// The admin Photos screen (WS-AD-6, WS-PH-3, WS-PH-8, WS-PH-10). Called by admin.mjs after the Access sign-in has been checked,
// so nothing here runs for anyone who is not signed in. Plain pages and forms; no script is needed.
import { layout } from "./layout.mjs";
import { SECURITY_HEADERS, jsonResponse, redirectTo, fromSite, bodyKind, readBody } from "./security.mjs";
import { addPhoto, replacePhoto, updatePhoto, movePhoto, deletePhoto, listAll, usage, servePhoto, MAX_PHOTO_BYTES } from "./photos.mjs";
import { knownSlots } from "./photo-slots.mjs";
import { photosPage, PHOTO_NOTICES, groupOf, groupSlug, slotAnchor } from "./photos-views.mjs";

const html = (body, status = 200) => new Response(layout({ title: "Photos", body, current: null, admin: true, scripts: ["/api/admin/admin.js"] }),
  { status, headers: { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8" } });
const redirect = redirectTo;
const fail = (status, error) => jsonResponse({ error }, status);

// The Photos screen; `error` shows a plain message above the page.
// `slot` is the place the admin was working on: its page opens with that place open.
async function screen(env, { notice = "", error = "", status = 200, slot = "" } = {}) {
  return html(photosPage({ slots: await knownSlots(env.DB), photos: await listAll(env.DB), usage: await usage(env.DB), notice, error, page: slot ? groupSlug(groupOf(slot)) : null, open: slot || null }), status);
}
// Back to the page and place the admin was on.
const back = (done, slot) => redirect(`/api/admin/photos?${slot ? `page=${groupSlug(groupOf(slot))}&` : ""}done=${done}${slot ? `&slot=${encodeURIComponent(slot)}#${slotAnchor(slot)}` : ""}`);
const slotOf = async (env, id) => (await listAll(env.DB)).find(p => p.id === id)?.slot ?? "";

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
    if (path === "/api/admin/photos") {
      const page = url.searchParams.get("page"), slot = url.searchParams.get("slot") ?? "";
      return html(photosPage({ slots: await knownSlots(env.DB), photos: await listAll(env.DB), usage: await usage(env.DB), notice: PHOTO_NOTICES[url.searchParams.get("done")] ?? "", page, open: slot || null }));
    }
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
      if (path.endsWith("/replace")) { const was = await slotOf(env, String(form.get("id") ?? "")); await replacePhoto(env, String(form.get("id") ?? ""), bytes); return back("replaced", was); }
      const slot = String(form.get("slot") ?? "");
      if (!(await knownSlots(env.DB)).some(s => s.id === slot)) return screen(env, { error: "Choose where the photo goes.", status: 400 });
      await addPhoto(env, { bytes, slot, alt: String(form.get("alt") ?? ""), now });
      return back("added", slot);
    } catch (e) { return screen(env, { error: messageOf(e), status: e?.name === "PhotoError" ? 400 : 500, slot: String(form.get("slot") ?? "") || await slotOf(env, String(form.get("id") ?? "")) }); }
  }

  if (bodyKind(request) !== "form") return fail(403, "forbidden");
  const body = await readBody(request, "form", 5000);
  if (!body) return fail(400, "bad_request");
  const id = String(body.id ?? ""), was = await slotOf(env, id);
  try {
    if (path === "/api/admin/photos/update") { await updatePhoto(env.DB, id, { alt: body.alt, focusX: body.focus_x, focusY: body.focus_y }); return back("saved", was); }
    if (path === "/api/admin/photos/move") { await movePhoto(env.DB, id, body.dir === "up" ? "up" : "down"); return back("moved", was); }
    if (path === "/api/admin/photos/delete") { await deletePhoto(env, id); return back("deleted", was); }
  } catch (e) { return screen(env, { error: messageOf(e), status: e?.name === "PhotoError" ? 400 : 500, slot: was }); }
  return fail(404, "not_found");
}
