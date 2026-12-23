// How uploaded photos appear on the pages (WS-PG-2, WS-PG-5, WS-PG-6, WS-LK-6, WS-PH-6). Pure: lists come from the Worker.
// The static pages carry markers like <!--photos:home-->; the Worker fills them in when it serves the page, so photos show
// at once and without scripts, and a slot with no photo stays plain white.
import { esc } from "./worker/layout.mjs";
import { SITE_TITLE, FOOTER } from "./pages.mjs";

export const MARKER = /<!--photos:([a-z0-9:-]+)-->/g;
export const marker = slot => `<!--photos:${slot}-->`;

// Focus point as classes (the content security policy allows no inline style): the nearest 10 percent, 0 to 100.
const step = n => Math.min(10, Math.max(0, Math.round((Number(n) || 0) / 10))) * 10;
const focusClasses = f => `fx-${step(f?.x ?? 50)} fy-${step(f?.y ?? 50)}`;
const dims = p => p.width && p.height ? ` width="${p.width}" height="${p.height}"` : "";
const img = (p, cls, lazy) => `<img class="${cls} ${focusClasses(p.focus)}" src="${esc(p.src)}" alt="${esc(p.alt || "")}"${dims(p)}${lazy ? ' loading="lazy"' : ""}>`;

// The Home carousel: nothing with no photos, one plain picture with one, a carousel with more. Without scripts only the first shows.
export function carousel(list, names) {
  if (!list.length) return "";
  if (list.length === 1) return img(list[0], "hero-photo", false);
  return `<div class="carousel" role="group" aria-roledescription="carousel" aria-label="Photos of ${esc(names.join(" and "))}">
<ul class="slides">
${list.map((p, i) => `<li class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">${img(p, "slide-photo", i > 0)}</li>`).join("\n")}
</ul>
</div>`;
}

// One wedding-party person's photo, or the plain round slot when there is none (WS-LK-6).
export const partyPhoto = list => list.length ? img(list[0], "party-photo", true) : '<span class="photo-slot" aria-hidden="true"></span>';

// A vendor's one picture in a circle, or nothing (WS-PG-15).
export const vendorPhoto = list => list.length ? img(list[0], "vendor-photo", true) : "";

// The photos of one attire event.
export const attireGallery = list => list.length ? `<div class="attire-photos">${list.map(p => img(p, "attire-photo", true)).join("")}</div>` : "";

// The Home page's centrepiece under the carousel (WS-PG-2): the full crest, large, as the heading (its alt text is the couple's names, so the page keeps a proper
// heading for screen readers), or the two names stacked with an ampersand when no crest is uploaded.
export const homeCrest = (list, names) => list.length
  ? `<h1 class="couple couple-crest"><img class="home-crest" src="/api/crest" alt="${esc(names.join(" & "))}"${dims(list[0])}></h1>`
  : `<h1 class="couple"><span>${esc(names[0])}</span><span class="amp">&amp;</span><span>${esc(names[1])}</span></h1>`;

// The footer of every page behind the passcode (WS-LK-3): the JC monogram, or the text line when none is uploaded. The sign-in page is drawn without it.
export const footerMonogram = list => list.length
  ? `<p class="footer-mono"><img class="footer-monogram" src="${esc(list[0].src)}" alt="${esc(SITE_TITLE)}"${dims(list[0])}></p>`
  : `<p>${esc(FOOTER)}</p>`;

// The header of every page but Home (WS-LK-3): the full crest linking to Home, or the text title when no crest is uploaded.
export const crestHeader = list => list.length
  ? `<a class="site-title crest-link" href="/"><img class="header-crest fx-${step(list[0].focus?.x ?? 50)} fy-${step(list[0].focus?.y ?? 50)}" src="/api/crest" alt="${esc(list[0].alt || "")}"></a>`
  : `<a class="site-title" href="/">${esc(SITE_TITLE)}</a>`;

// The crest in the top right of the open mobile menu (WS-LK-4): decorative (the page's own crest or title already names the site), nothing when none is uploaded.
export const menuCrest = list => list.length
  ? `<img class="menu-crest" src="/api/crest" alt="" aria-hidden="true">` : "";

// An accommodation block's photos (the Villa, WS-PG-4): nothing with none, one plain picture with one, and with more the first as the
// big picture over a row of small ones. Without scripts each small one is a link that opens its photo; the page script
// (gallery.js) makes a tap show it in the big spot instead.
export function accommodationPhoto(list) {
  if (!list.length) return "";
  if (list.length === 1) return img(list[0], "villa-photo", true);
  return `<div class="villa-gallery" role="group" aria-roledescription="gallery" aria-label="Photos of the villa">
${img(list[0], "villa-photo", true)}
<ul class="villa-thumbs">
${list.map((p, i) => `<li><a class="villa-thumb" href="${esc(p.src)}" target="_blank" rel="noopener" aria-label="Photo ${i + 1} of ${list.length}: ${esc(p.alt || "villa")}"${i === 0 ? ' aria-current="true"' : ""}>${img(p, "villa-thumb-photo", true).replace(/ alt="[^"]*"/, ' alt=""')}</a></li>`).join("\n")}
</ul>
</div>`;
}

// The Things To Do map (WS-PG-7): one picture at full width and uncropped, a link to the picture itself so a tap opens it at full size.
export const mapPhoto = list => list.length
  ? `<a class="map-link" href="${esc(list[0].src)}" target="_blank" rel="noopener" aria-label="Open the map full size (opens in a new tab)">${img(list[0], "map-photo", false)}</a>` : "";

// The "Visuals to come" note stays until at least one attire photo exists (WS-PG-6).
const NOTE = '<p class="coming">Visuals to come.</p>';

// Replaces every marker in a page with the photos for it. `bySlot` maps a slot id to its list; `names` are the couple's names.
export function fillPhotos(html, bySlot, names = ["Jenna", "Cameron"]) {
  const anyAttire = Object.keys(bySlot).some(k => k.startsWith("attire:") && bySlot[k].length);
  return html.replace(MARKER, (_, slot) => {
    const list = bySlot[slot] || [];
    if (slot === "home") return carousel(list, names);
    if (slot === "map") return mapPhoto(list);
    if (slot === "crest") return crestHeader(list);
    if (slot === "menu-crest") return menuCrest(bySlot.crest || []);
    if (slot === "monogram") return footerMonogram(list);
    if (slot === "home-crest") return homeCrest(bySlot.crest || [], names);
    if (slot.startsWith("party:")) return partyPhoto(list);
    if (slot.startsWith("accommodation:")) return accommodationPhoto(list);
    if (slot.startsWith("vendor:")) return vendorPhoto(list);
    if (slot.startsWith("attire:")) return attireGallery(list);
    if (slot === "attire-note") return anyAttire ? "" : NOTE;
    return "";
  });
}

// The slots a page asks for (so the Worker reads only those).
export const slotsIn = html => [...new Set([...html.matchAll(MARKER)].map(m => m[1] === "home-crest" || m[1] === "menu-crest" ? "crest" : m[1]))].filter(s => s !== "attire-note");
export const hasMarkers = html => /<!--photos:/.test(html);
