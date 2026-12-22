// HTML for the admin Photos screen (WS-AD-6). Pure functions; every alt text and label goes through esc() (WS-SC-3).
import { esc } from "./layout.mjs";
import { bar } from "./admin-views.mjs";
import { minWidth } from "./photos.mjs";

export const PHOTO_NOTICES = { added: "Photo uploaded. Location and camera details were removed.", saved: "Saved.", moved: "Moved.", deleted: "Photo deleted.", replaced: "Photo replaced. Location and camera details were removed." };

const mb = n => (n / (1024 * 1024)).toFixed(1);

// The Photos screen: usage, then one section per slot with its photos and an upload form.
export function photosPage({ slots, photos, usage, notice = "", error = "" }) {
  const by = new Map(slots.map(s => [s.id, []]));
  for (const p of photos) (by.get(p.slot) ?? by.set(p.slot, []).get(p.slot)).push(p);
  const label = id => slots.find(s => s.id === id)?.label ?? `${id} (no longer on a page)`;
  const section = id => {
    const list = by.get(id) ?? [], slot = slots.find(s => s.id === id), full = slot && list.length >= slot.limit;
    const items = list.map((p, i) => `<li class="photo-item">
<img src="/api/admin/photos/file/${esc(p.name)}" alt="${esc(p.alt)}" width="160" loading="lazy">
<form method="post" action="/api/admin/photos/update" class="admin-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<p><label>Alt text (what the photo shows)<br><input type="text" name="alt" value="${esc(p.alt)}" maxlength="300" required></label></p>
<p><label>Focus across (0 to 100) <input type="number" name="focus_x" min="0" max="100" value="${p.focus_x}"></label>
<label>down (0 to 100) <input type="number" name="focus_y" min="0" max="100" value="${p.focus_y}"></label></p>
<p class="hint">${p.width && p.height ? `${p.width} × ${p.height} px, ` : ""}${mb(p.bytes)} MB. The focus point keeps that part of the picture in view when it is cropped.</p>
${p.width && p.width < minWidth(p.slot) ? `<p class="form-error" role="alert">This picture is only ${p.width} px wide. It may look soft here; use one at least ${minWidth(p.slot)} px wide (an original from the camera, not a copy sent by message or email).</p>` : ""}
<p><button class="button small" type="submit">Save</button>
<button class="button small" type="submit" formaction="/api/admin/photos/move" formnovalidate name="dir" value="up"${i === 0 ? " disabled" : ""}>Move up</button>
<button class="button small" type="submit" formaction="/api/admin/photos/move" formnovalidate name="dir" value="down"${i === list.length - 1 ? " disabled" : ""}>Move down</button>
<button class="link-button danger" type="submit" formaction="/api/admin/photos/delete" formnovalidate data-confirm="Delete this photo? It is removed from the site for good.">Delete</button></p>
</form>
<form method="post" action="/api/admin/photos/replace" enctype="multipart/form-data" class="admin-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<p><label>Replace the picture <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label> <button class="button small" type="submit">Replace</button></p>
</form></li>`).join("\n");
    const add = !slot ? '<p class="hint">This place is not on any page now, so nothing can be added to it. You can still edit or delete its photos.</p>' : full ? `<p class="hint">${slot.limit === 1 ? "This place holds one photo; use Replace above." : `Full: at most ${slot.limit} photos.`}</p>` : `<form method="post" action="/api/admin/photos/upload" enctype="multipart/form-data" class="admin-form">
<input type="hidden" name="slot" value="${esc(id)}">
<p><label>Photo (JPEG, PNG or WebP, up to 25 MB) <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required></label></p>
<p><label>Alt text (what the photo shows, for screen readers)<br><input type="text" name="alt" maxlength="300" required></label></p>
<p><button class="button" type="submit">Upload</button></p></form>`;
    const warn = id === "crest" ? '<p class="hint"><strong>Anyone who opens the website can see this crest, even without the passcode</strong>, because the sign-in page shows it. Every other photo stays behind the passcode.</p>' : "";
    return `<section class="photo-slot-admin"><h3 class="photo-slot-title">${esc(label(id))}</h3><div class="photo-slot-body">${warn}<ul class="photo-list">${items}</ul>${add}</div></section>`;
  };
  // Places are grouped under the page they appear on, in the order of the site's menu.
  const groupOf = id => id === "home" || id === "monogram" ? "Welcome" : id === "crest" ? "Sign-in" : id === "map" ? "Things To Do" : id.startsWith("accommodation:") ? "Guest Accommodation" : id.startsWith("vendor:") ? "Vendors" : id.startsWith("attire:") ? "Wedding Attire" : id.startsWith("party:") ? "Wedding Party" : "Other";
  const order = ["Welcome", "Sign-in", "Guest Accommodation", "Vendors", "Wedding Attire", "Wedding Party", "Things To Do", "Other"];
  const ids = [...slots.map(s => s.id), ...[...by.keys()].filter(k => !slots.some(s => s.id === k))];
  return `<h1 class="page-title">Photos</h1>
${bar("photos")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<p class="hint">${usage.photos} photo${usage.photos === 1 ? "" : "s"}, ${mb(usage.bytes)} MB of the free 10,000 MB.${usage.warn ? " <strong>Getting full: free some space before adding more.</strong>" : ""} Photos are stored exactly as uploaded, with location and camera details removed and nothing resized or compressed.</p>
${order.map(g => { const mine = ids.filter(id => groupOf(id) === g); return mine.length ? `<section class="photo-page" aria-labelledby="pp-${esc(g.toLowerCase().replace(/[^a-z]+/g, "-"))}"><h2 class="photo-page-title" id="pp-${esc(g.toLowerCase().replace(/[^a-z]+/g, "-"))}">${esc(g)} page</h2>\n${mine.map(section).join("\n")}</section>` : ""; }).join("\n")}`;
}
