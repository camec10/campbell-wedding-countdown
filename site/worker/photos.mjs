// Website photos (WS-PH-1 to WS-PH-10): pictures in the private R2 bucket (binding PHOTOS), their records in D1.
// Uploads go through addPhoto, which removes metadata first and never stores a file it could not clean.
import { stripPhoto, dimensions, PhotoError } from "./photo-strip.mjs";

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_ALT = 300;
export const HOME_LIMIT = 8;
export const NAME_RE = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
export const SLOT_RE = /^(home|crest|monogram|frame|map|party:[a-z0-9-]{1,40}|attire:[a-z0-9-]{1,40}|accommodation:[a-z0-9-]{1,40}|vendor:[a-z0-9-]{1,40})$/;
export { PhotoError };

// How many photos a slot holds (WS-PH-7): the Home carousel 8, a wedding-party person 1, an accommodation block 5, the Things To Do map 1, an attire event 8.
// The narrowest picture, in pixels, that still looks sharp in its place on a 3x phone or a 2x laptop screen (WS-AD-6); the admin warns below it.
export const minWidth = slot => slot === "home" ? 2400 : slot === "map" ? 1600 : slot === "crest" ? 800 : slot === "frame" ? 380 : slot.startsWith("vendor:") ? 1400 : slot.startsWith("accommodation:") ? 2000 : slot.startsWith("attire:") ? 2000 : 500;
export const slotLimit = slot => slot === "map" || slot === "crest" || slot === "monogram" || slot === "frame" || slot.startsWith("party:") || slot.startsWith("vendor:") ? 1 : slot.startsWith("accommodation:") ? 5 : HOME_LIMIT;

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
  const limit = slotLimit(slot);
  const { results: held } = await env.DB.prepare("SELECT COUNT(*) AS n FROM photos WHERE slot = ?").bind(slot).all();
  if (held[0].n >= limit) throw new PhotoError(limit === 1 ? "This place holds one photo. Replace the one that is there instead." : `This place holds at most ${limit} photos.`);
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
  return results.map(publicPhoto);
}
// What a page may know about a photo: its address, alt text, focus point and size when known.
const publicPhoto = r => ({ src: `/api/photos/${r.name}`, alt: r.alt, focus: { x: r.focus_x, y: r.focus_y }, ...(r.width && r.height ? { width: r.width, height: r.height } : {}) });

// The public lists of several slots at once, as { slot: [photo, ...] } in the same shape as listSlot (the Worker fills page markers with these).
export async function listSlots(db, slots) {
  const out = Object.fromEntries(slots.map(s => [s, []]));
  if (!slots.length) return out;
  const { results } = await db.prepare(`SELECT slot, name, alt, focus_x, focus_y, width, height FROM photos WHERE slot IN (${slots.map(() => "?").join(",")}) ORDER BY position, created_at`).bind(...slots).all();
  for (const r of results) out[r.slot].push(publicPhoto(r));
  return out;
}

// GET /api/crest (WS-PH-11): the one picture open without the passcode, so the sign-in page can show it. It streams whatever the `crest` slot
// holds, never a name or a list; with none uploaded it is a plain 404. A short cache, because replacing the crest changes the picture.
export async function serveCrest(env, headers) {
  const { results } = await env.DB.prepare("SELECT name FROM photos WHERE slot = 'crest' ORDER BY position, created_at LIMIT 1").bind().all();
  const res = await servePhoto(env, results.length ? results[0].name : "", headers);
  if (res.status !== 200) return res;
  const out = new Response(res.body, res); out.headers.set("cache-control", "public, max-age=300"); return out;
}

// GET /api/crest-icon (WS-PH-11): the site's icon for the browser tab, bookmark and home screen, open without the passcode because the sign-in page links it.
// It is the JC monogram when one is uploaded, otherwise the crest, as a small square PNG (192 px, or 180 px with `?solid=1`; clear background, or on white with `?solid=1` for the iPhone
// home screen) made by the Cloudflare Images binding. The full monogram file never leaves the passcode: only the resized icon does, and where the binding is
// missing or resizing fails the icon is the crest (which is public anyway), or a 404 with no crest.
export async function serveCrestIcon(env, headers, solid = false) {
  // Cloudflare's `background` takes #RRGGBB, a colour name or rgb()/rgba(); an 8-digit hex is refused. The default is white, so a clear icon asks for rgba(0,0,0,0).
  const CLEAR = "rgba(0,0,0,0)", WHITE = "#ffffff";
  const resize = async (res, background) => {
    const size = solid ? 180 : 192;   // Google wants a multiple of 48 px for its search icon; the iPhone home screen wants 180
    try {
      const out = await env.IMAGES.input(res.body).transform({ width: size, height: size, fit: "pad", background }).output({ format: "image/png" });
      return new Response(out.response().body, { status: 200, headers: { ...headers, "content-type": "image/png", "cache-control": "public, max-age=300" } });
    } catch (e) { console.error("crest-icon resize failed", background, String(e?.message ?? e).slice(0, 200)); return null; }
  };
  // The clear icon is tried first, then the white one, so a refused clear background never sends a full-size picture as the tab icon.
  const backgrounds = solid ? [WHITE] : [CLEAR, WHITE];
  if (env.IMAGES) {
    const { results } = await env.DB.prepare("SELECT name FROM photos WHERE slot = 'monogram' ORDER BY position, created_at LIMIT 1").bind().all();
    for (const bg of backgrounds) {
      if (!results.length) break;
      const mono = await servePhoto(env, results[0].name, headers);
      if (mono.status !== 200) break;
      const out = await resize(mono, bg); if (out) return out;
    }
    for (const bg of backgrounds) {
      const crest = await serveCrest(env, headers);
      if (crest.status !== 200) break;
      const out = await resize(crest, bg); if (out) return out;
    }
  }
  return serveCrest(env, headers);
}

// GET /api/frame (WS-PG-3): the picture in the `frame` slot, the border of each Schedule day, read by the page's stylesheet. Unlike /api/crest it stays behind the
// passcode (only the pages themselves ask for it). It streams whatever the slot holds, never a name or a list; with none uploaded it is a plain 404 and the
// stylesheet's plain thin line shows instead. A short cache, because replacing it changes the picture.
export async function serveFrame(env, headers) {
  const { results } = await env.DB.prepare("SELECT name FROM photos WHERE slot = 'frame' ORDER BY position, created_at LIMIT 1").bind().all();
  const res = await servePhoto(env, results.length ? results[0].name : "", headers);
  if (res.status !== 200) return res;
  const out = new Response(res.body, res); out.headers.set("cache-control", "public, max-age=300"); return out;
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

// Moves a photo one place up or down inside its slot by swapping positions with its neighbour (WS-AD-6).
export async function movePhoto(db, id, direction) {
  const { results: me } = await db.prepare("SELECT slot FROM photos WHERE id = ?").bind(id).all();
  if (!me.length) return false;
  const { results: all } = await db.prepare("SELECT id FROM photos WHERE slot = ? ORDER BY position, created_at").bind(me[0].slot).all();
  const ids = all.map(r => r.id), at = ids.indexOf(id), to = direction === "up" ? at - 1 : at + 1;
  if (to < 0 || to >= ids.length) return true;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  for (let i = 0; i < ids.length; i++) await db.prepare("UPDATE photos SET position = ? WHERE id = ?").bind(i, ids[i]).run();
  return true;
}

// Replaces the picture of an existing photo and keeps its place, alt text and focus. The new object is stored first; the old one is removed
// only after the row points at the new one, so a failure never leaves a row without a picture (WS-PH-10).
export async function replacePhoto(env, id, bytes) {
  const { results } = await env.DB.prepare("SELECT name FROM photos WHERE id = ?").bind(id).all();
  if (!results.length) throw new PhotoError("That photo no longer exists.");
  if (!bytes || bytes.byteLength === 0) throw new PhotoError("That file is empty.");
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new PhotoError("That photo is over 25 MB.");
  const clean = stripPhoto(bytes), size = dimensions(clean.bytes), name = `${hex(16)}.${clean.ext}`;
  await env.PHOTOS.put(`p/${name}`, clean.bytes, { httpMetadata: { contentType: clean.type } });
  try {
    await env.DB.prepare("UPDATE photos SET name = ?, type = ?, bytes = ?, width = ?, height = ? WHERE id = ?")
      .bind(name, clean.type, clean.bytes.length, size.width, size.height, id).run();
  } catch (e) {
    await env.PHOTOS.delete(`p/${name}`);
    throw e;
  }
  await env.PHOTOS.delete(`p/${results[0].name}`);
}
