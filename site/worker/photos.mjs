// Website photos (WS-PH-1 to WS-PH-10): pictures in the private R2 bucket (binding PHOTOS), their records in D1.
// Uploads go through addPhoto, which removes metadata first and never stores a file it could not clean.
import { stripPhoto, dimensions, PhotoError } from "./photo-strip.mjs";

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_ALT = 300;
export const HOME_LIMIT = 8;
export const NAME_RE = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
export const SLOT_RE = /^(home|party:[a-z0-9-]{1,40}|attire:[a-z0-9-]{1,40})$/;
export { PhotoError };

const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
const clampPct = v => Math.min(100, Math.max(0, Math.round(Number(v)))) || 0;

// Cleans an upload and stores it: R2 first, then the D1 row; if the row fails the object is removed again (WS-PH-10).
// Returns the new photo's public fields. Throws PhotoError with a plain message when the upload is refused.
export async function addPhoto(env, { bytes, slot, alt, now }) {
  if (!SLOT_RE.test(slot || "")) throw new PhotoError("Choose where the photo goes.");
  const text = String(alt ?? "").trim();
  if (!text) throw new PhotoError("Write a short description of the photo (alt text) first.");
  if (text.length > MAX_ALT) throw new PhotoError(`The description can be at most ${MAX_ALT} characters.`);
  if (!bytes || bytes.byteLength === 0) throw new PhotoError("That file is empty.");
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new PhotoError("That photo is over 25 MB.");
  if (slot === "home") {
    const { results } = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE slot = 'home'").bind().all();
    if (results[0].n >= HOME_LIMIT) throw new PhotoError(`The Home carousel holds at most ${HOME_LIMIT} photos.`);
  }
  const clean = stripPhoto(bytes);
  const size = dimensions(clean.bytes);
  const id = hex(8), name = `${hex(16)}.${clean.ext}`;
  await env.PHOTOS.put(`p/${name}`, clean.bytes, { httpMetadata: { contentType: clean.type } });
  try {
    const { results } = await env.DB.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS next FROM photos WHERE slot = ?").bind(slot).all();
    await env.DB.prepare("INSERT INTO photos (id, name, type, bytes, width, height, slot, position, alt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, name, clean.type, clean.bytes.length, size.width, size.height, slot, results[0].next, text, now).run();
  } catch (e) {
    await env.PHOTOS.delete(`p/${name}`);
    throw e;
  }
  return { id, name };
}

// The public list for one slot, in order (WS-PH-6): only what a page needs.
export async function listSlot(db, slot) {
  const { results } = await db.prepare("SELECT name, alt, focus_x, focus_y, width, height FROM photos WHERE slot = ? ORDER BY position, created_at").bind(slot).all();
  return results.map(r => ({ src: `/api/photos/${r.name}`, alt: r.alt, focus: { x: r.focus_x, y: r.focus_y },
    ...(r.width && r.height ? { width: r.width, height: r.height } : {}) }));
}

// Every photo with its admin fields, for the Photos screen later (WS-AD-6).
export async function listAll(db) {
  const { results } = await db.prepare("SELECT id, name, type, bytes, width, height, slot, position, alt, focus_x, focus_y, created_at FROM photos ORDER BY slot, position, created_at").bind().all();
  return results;
}

// Alt text and focus point (WS-PH-8). Alt text may not be emptied.
export async function updatePhoto(db, id, { alt, focusX, focusY }) {
  const text = String(alt ?? "").trim();
  if (!text) throw new PhotoError("Write a short description of the photo (alt text) first.");
  if (text.length > MAX_ALT) throw new PhotoError(`The description can be at most ${MAX_ALT} characters.`);
  await db.prepare("UPDATE photos SET alt = ?, focus_x = ?, focus_y = ? WHERE id = ?").bind(text, clampPct(focusX ?? 50), clampPct(focusY ?? 50), id).run();
}

// Removes the record and then the object. A leftover object (never a leftover record) is the worst a failure can leave.
export async function deletePhoto(env, id) {
  const { results } = await env.DB.prepare("SELECT name FROM photos WHERE id = ?").bind(id).all();
  if (!results.length) return false;
  await env.DB.prepare("DELETE FROM photos WHERE id = ?").bind(id).run();
  await env.PHOTOS.delete(`p/${results[0].name}`);
  return true;
}

// Storage used and photo count for the admin warning at 8 GB or 60 photos (WS-PH-9).
export async function usage(db) {
  const { results } = await db.prepare("SELECT COUNT(*) AS photos, COALESCE(SUM(bytes), 0) AS bytes FROM photos").bind().all();
  const { photos, bytes } = results[0];
  return { photos, bytes, warn: bytes >= 8 * 1024 ** 3 || photos >= 60 };
}

// GET /api/photos/<name> (WS-PH-5): the stored picture. Unknown or oddly named files are a plain 404; the bucket is never listed.
export async function servePhoto(env, name, headers) {
  const notFound = () => new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
  if (!NAME_RE.test(name || "")) return notFound();
  const obj = await env.PHOTOS.get(`p/${name}`);
  if (!obj) return notFound();
  const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
  return new Response(obj.body, { status: 200, headers: { ...headers, "content-type": type, "cache-control": "public, max-age=31536000, immutable" } });
}
