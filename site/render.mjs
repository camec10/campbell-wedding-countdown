// The body of each static page (WS-PG-2 to WS-PG-8), built from content (WS-PG-9). Pure: content is passed in.
import { esc } from "./worker/layout.mjs";

// Text with **bold** runs, escaped first so nothing in content can become markup.
export const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((\/[a-z-]*)\)/g, '<a href="$2">$1</a>');
// FAQ text: the deadline and contact markers become the spots the page script fills (WS-PG-8).
const faqText = s => rich(s).replace("{{deadline}}", '<span id="faq-deadline">the deadline on your invitation</span>').replace("{{contact}}", '<span id="faq-contact" class="contact-lines">Contact details are coming soon.</span>');
const paragraphs = list => list.map(p => `<p>${rich(p)}</p>`).join("\n");
// A photo slot: the picture when supplied, otherwise nothing (plain white, WS-LK-6).
const photo = (p, cls) => p ? `<img class="${cls}" src="${esc(p.src)}" alt="${esc(p.alt || "")}">` : "";
// The Home photo carousel (WS-PG-2, WS-LK-6): nothing with no photos, one plain picture with one, a carousel with more.
// Without scripts only the first picture shows; carousel.js adds the controls and the slow fade.
function carousel(list, names) {
  if (!list.length) return "";
  if (list.length === 1) return photo(list[0], "hero-photo");
  return `<div class="carousel" role="group" aria-roledescription="carousel" aria-label="Photos of ${esc(names.join(" and "))}">
<ul class="slides">
${list.map((p, i) => `<li class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}"><img src="${esc(p.src)}" alt="${esc(p.alt || "")}"${i ? ' loading="lazy"' : ""}></li>`).join("\n")}
</ul>
</div>`;
}
const mapUrl = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// Home (WS-PG-2).
export function home(c) {
  const h = c.HOME, story = h.loveStory;
  return `<section class="hero">
${carousel(h.photos || [], h.names)}
<h1 class="couple"><span>${esc(h.names[0])}</span><span class="amp">&amp;</span><span>${esc(h.names[1])}</span></h1>
<p class="when">${esc(h.dates)}</p>
<p class="where">${esc(h.place)}</p>
<p class="countdown" id="countdown" data-date="${esc(h.countdownDate)}" aria-live="off"><span data-unit="days">0</span> days <span data-unit="hours">0</span> hours <span data-unit="minutes">0</span> minutes <span data-unit="seconds">0</span> seconds</p>
<p><a class="button" href="/rsvp">RSVP</a></p>
</section>${story.paragraphs.length ? `
<section class="story"><h2 class="section-title">Love Story</h2>${story.subtitle ? `\n<p class="subtitle">${esc(story.subtitle)}</p>` : ""}
${paragraphs(story.paragraphs)}</section>` : ""}`;
}

// Schedule (WS-PG-3). The Worker serves the event files at /calendar/<id>.ics (WS-PG-9).
export function schedule(c) {
  if (!c.EVENTS.length) return `<h1 class="page-title">Schedule</h1>\n<p class="coming">The schedule will be posted here soon.</p>`;
  const days = c.EVENTS.map(d => `<section class="day"><h2 class="day-title">${esc(d.day)}</h2>
${d.items.map(e => `<article class="event">
<h3>${esc(e.name)}</h3>
<p class="time">${esc(e.time)}</p>${e.venue ? `\n<p class="venue">${esc(e.venue)}</p>` : ""}${e.address ? `\n<p class="address">${esc(e.address)} · <a href="${esc(e.mapUrl || mapUrl(e.mapQuery || [e.venue, e.address].filter(Boolean).join(", ")))}" target="_blank" rel="noopener">Map</a></p>` : ""}${e.attire ? `\n<p class="attire">Attire: ${esc(e.attire)}</p>` : ""}${e.notes ? `\n<p>${rich(e.notes)}</p>` : ""}
<p><a class="button small" href="/calendar/${esc(e.id)}.ics" download>Add to calendar</a></p>
</article>`).join("\n")}</section>`).join("\n");
  return `<h1 class="page-title">Schedule</h1>\n${days}`;
}

// Guest Accommodation (WS-PG-4).
export function accommodation(c) {
  if (!c.ACCOMMODATION.length) return `<h1 class="page-title">Guest Accommodation</h1>\n<p class="coming">Details about where we’ll stay are coming soon.</p>`;
  return `<h1 class="page-title">Guest Accommodation</h1>\n${c.ACCOMMODATION.map(b => `<section class="block">
<h2 class="section-title">${esc(b.heading)}</h2>
<p class="strong">${esc(b.name)}</p>${b.address ? `\n<p>${esc(b.address)}</p>` : ""}${b.text ? `\n<p>${rich(b.text)}</p>` : ""}${b.url ? `\n<p><a class="button" href="${esc(b.url)}" target="_blank" rel="noopener">View</a></p>` : ""}
</section>`).join("\n")}`;
}

// Wedding Party (WS-PG-5).
export function weddingParty(c) {
  return `<h1 class="page-title">Wedding Party</h1>
<ul class="party-grid">
${c.WEDDING_PARTY.map(p => `<li>${photo(p.photo, "party-photo") || `<span class="photo-slot" aria-hidden="true"></span>`}<span class="person">${esc(p.name)}</span><span class="role">${esc(p.role)}</span></li>`).join("\n")}
</ul>`;
}

// Vendors (WS-PG-13): one block per vendor with its photo, type, name, description and Instagram link.
export function vendors(c) {
  if (!c.VENDORS.length) return `<h1 class="page-title">Vendors</h1>\n<p class="coming">The people behind our celebration will be listed here soon.</p>`;
  return `<h1 class="page-title">Vendors</h1>
<p class="intro">The people who are making our celebration what it is.</p>
<ul class="vendor-list">
${c.VENDORS.map(v => `<li class="vendor">${photo(v.photo, "vendor-photo")}
<p class="vendor-type">${esc(v.type)}</p>
<h2 class="vendor-name">${esc(v.name)}</h2>${v.description ? `\n<p>${rich(v.description)}</p>` : ""}${v.instagram ? `\n<p><a class="button small" href="https://www.instagram.com/${esc(v.instagram)}/" target="_blank" rel="noopener">Instagram @${esc(v.instagram)}</a></p>` : ""}</li>`).join("\n")}
</ul>`;
}

// The attire lines of one entry.
const attireLines = a => a.line ? `<p>${esc(a.line)}</p>` : `<p><strong>Ladies:</strong> ${esc(a.ladies || "")}</p>\n<p><strong>Gentlemen:</strong> ${esc(a.gentlemen || "")}</p>`;

// Wedding Attire (WS-PG-6).
export function attire(c) {
  return `<h1 class="page-title">Wedding Attire</h1>
${c.ATTIRE.map(a => `<section class="block"><h2 class="section-title">${esc(a.event)}</h2>\n<p class="strong">${esc(a.look)}</p>\n${attireLines(a)}</section>`).join("\n")}
<p class="coming">Visuals to come.</p>`;
}

// Things To Do (WS-PG-7).
export function thingsToDo(c) {
  return `<h1 class="page-title">Things To Do</h1>
<ol class="places">
${c.THINGS_TO_DO.map(t => `<li><h2>${esc(t.name)}</h2>
<p class="region">${esc(t.region)}</p>
<p>${esc(t.blurb)}</p>
<p><strong>Main Attractions:</strong> ${esc(t.attractions)}</p>${t.url ? `\n<p><a class="button small" href="${esc(t.url)}" target="_blank" rel="noopener">View</a></p>` : ""}</li>`).join("\n")}
</ol>`;
}

// The dress-code list (WS-PG-8) built from the attire content: a line per event, as on the Wedding Attire page.
const dressList = c => c.ATTIRE.map(a => `<p><strong>${esc([a.date, a.event].filter(Boolean).join(" | "))} — ${esc(a.look)}</strong><br>${
  a.line ? esc(a.line) : [a.ladies && `Ladies: ${esc(a.ladies)}`, a.gentlemen && `Gentlemen: ${esc(a.gentlemen)}`].filter(Boolean).join("<br>")}</p>`).join("\n");

// FAQs (WS-PG-8): collapsed details elements, so they open by click or keyboard even without scripts.
export function faqs(c) {
  const part = (c, x) => typeof x === "string" ? `<p>${faqText(x)}</p>` : x.dress ? dressList(c) : "";
  const body = f => f.answer ? f.answer.map(x => part(c, x)).join("\n") : "<p>Answer coming soon.</p>";
  return `<h1 class="page-title">FAQs</h1>
<div class="faqs">
${c.FAQS.map(f => `<details id="${esc(f.id)}"><summary><h2>${esc(f.q)}</h2></summary>\n<div class="answer">${body(f)}</div></details>`).join("\n")}
</div>`;
}
