// The body of each static page (WS-PG-2 to WS-PG-8), built from content (WS-PG-9). Pure: content is passed in.
import { esc } from "./worker/layout.mjs";
import { iconFor, iconSvg } from "./icons.mjs";
import { marker } from "./photo-html.mjs";
import { slug } from "./slug.mjs";

// Text with **bold** runs, escaped first so nothing in content can become markup.
export const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((\/[a-z-]*)\)/g, '<a href="$2">$1</a>');
// FAQ text: the deadline and contact markers become the spots the page script fills (WS-PG-8).
const faqText = s => rich(s).replaceAll("{{deadline}}", '<span id="faq-deadline">the deadline on your invitation</span>').replaceAll("{{contact}}", '<span id="faq-contact" class="contact-lines">Contact details are coming soon.</span>');
const paragraphs = list => list.map(p => `<p>${rich(p)}</p>`).join("\n");

// Home (WS-PG-2).
export function home(c) {
  const h = c.HOME, story = h.loveStory;
  return `<section class="hero">
${marker("home")}
${marker("home-crest")}
<p class="when">${esc(h.dates)}</p>
<p class="where">${esc(h.place)}</p>
<div class="countdown" id="countdown" data-date="${esc(h.countdownDate)}" aria-live="off"><p class="cd-col"><span class="cd-n" data-unit="days">0</span><span class="cd-l" data-label="days">Days</span></p><p class="cd-col"><span class="cd-n" data-unit="hours">0</span><span class="cd-l" data-label="hours">Hours</span></p><p class="cd-col"><span class="cd-n" data-unit="minutes">0</span><span class="cd-l" data-label="minutes">Minutes</span></p><p class="cd-col"><span class="cd-n" data-unit="seconds">0</span><span class="cd-l" data-label="seconds">Seconds</span></p></div>
<p><a class="button" href="/rsvp">RSVP</a></p>
</section>${story.paragraphs.length ? `
<section class="story"><h2 class="section-title">Love Story</h2>${story.subtitle ? `\n<p class="subtitle">${esc(story.subtitle)}</p>` : ""}
${paragraphs(story.paragraphs)}</section>` : ""}`;
}

// WS-PG-3: the one line under each day heading, drawn from Jenna's design: a thin straight line whose two ends copy the top of the J in the crest turned on its side
// (a small pointed bud between two slim leaves that curl outward and down to a round tip, on a neck that flares into the line), the bud pointing outward.
// Inline SVG, decorative, one flat color (the site's text color, via currentColor). The ornament is drawn upright in a 0-200 box (bud tip at the top, neck at the bottom) and turned to lie along the line.
const DAY_RULE_OPEN = `<svg class="day-rule" viewBox="0 0 330 32" width="330" height="32" aria-hidden="true" focusable="false">`;
const DAY_RULE_HALF = "M0 0C10.1 14 31.1 34 31.1 60C50.4 56 84 50 105 70C120.1 78 119.3 108 100.8 110C87.4 111 82.3 96 90.7 90C75.6 88 55.4 90 43.7 114C33.6 136 25.2 184 9.2 228L0 228Z";
const DAY_RULE_END = `<g transform="translate(1.5 16) rotate(-90) scale(0.065)" fill="currentColor"><path d="${DAY_RULE_HALF}"/><path d="${DAY_RULE_HALF}" transform="scale(-1 1)"/></g>`;
const DAY_RULE_BODY = `<rect x="15" y="15.3" width="300" height="1.4" fill="currentColor"/>${DAY_RULE_END}<g transform="translate(330 0) scale(-1 1)">${DAY_RULE_END}</g></svg>`;
const DAY_RULE = DAY_RULE_OPEN + DAY_RULE_BODY;

// WS-PG-3: the frame around each day, inspired by the leafy sprigs and curled flourishes of the crest. Inline SVG, decorative, one flat color (the light gold, via currentColor):
// a vine of small leaves along every edge and a curled corner flourish that closes the inner rule (its fill covers only the 11 px edge band, never the text). The vine tiles never stretch (an SVG pattern), so the frame fits any width.
const VINE_TILE = `<path d="M0 5C4 0.5 8 0.5 12 5S20 9.5 24 5" fill="none" stroke="currentColor" stroke-width=".9"/><path d="M4.5 2.6C6.5 0.2 9.8 0.3 11 1.6C9 3.8 6.8 4 4.5 2.6Z" fill="currentColor"/><path d="M14.5 7.4C16.5 9.8 19.8 9.7 21 8.4C19 6.2 16.8 6 14.5 7.4Z" fill="currentColor"/>`;
const FRAME_CORNER = `<path d="M0 0H30V11H11V30H0Z" fill="var(--gold-tint)"/><path d="M30 10.5H20C14 10.5 10.5 14 10.5 20V30" fill="none" stroke="currentColor" stroke-width="1"/><path d="M24 6.2C14 6.2 6.2 14 6.2 24" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="6.2" cy="26.4" r="1.3" fill="currentColor"/><circle cx="26.4" cy="6.2" r="1.3" fill="currentColor"/><path d="M14 4.2C17 1 22.5 1.4 25 4C21.5 7 17 7 14 4.2Z" fill="currentColor"/><path d="M4.2 14C1 17 1.4 22.5 4 25C7 21.5 7 17 4.2 14Z" fill="currentColor"/><circle cx="3.6" cy="3.6" r="1.7" fill="currentColor"/>`;
function dayFrame(i) {
  const id = `vine${i}`, idv = `vinev${i}`;
  const corner = (x, y, sx, sy) => `<svg x="${x}" y="${y}" width="30" height="30" overflow="visible"><g transform="scale(${sx} ${sy})">${FRAME_CORNER}</g></svg>`;
  return `<svg class="day-frame" aria-hidden="true" focusable="false"><defs>`
    + `<pattern id="${id}" width="24" height="10" patternUnits="userSpaceOnUse">${VINE_TILE}</pattern>`
    + `<pattern id="${idv}" width="24" height="10" patternUnits="userSpaceOnUse" patternTransform="translate(10 0) rotate(90)">${VINE_TILE}</pattern></defs>`
    + `<rect x="24" y="0" width="100%" height="10" fill="url(#${id})"/><rect x="0" y="24" width="10" height="100%" fill="url(#${idv})"/>`
    + `<svg x="0" y="100%" overflow="visible"><rect x="24" y="-10" width="100%" height="10" fill="url(#${id})"/></svg>`
    + `<svg x="100%" y="0" overflow="visible"><rect x="-10" y="24" width="10" height="100%" fill="url(#${idv})"/></svg>`
    + `<svg x="0" y="0" overflow="visible">${corner(0, 0, 1, 1)}</svg><svg x="100%" y="0" overflow="visible">${corner(0, 0, -1, 1)}</svg>`
    + `<svg x="0" y="100%" overflow="visible">${corner(0, 0, 1, -1)}</svg><svg x="100%" y="100%" overflow="visible">${corner(0, 0, -1, -1)}</svg></svg>`;
}

// Schedule (WS-PG-3): each event has a thin black-and-white icon above its name (WS-PG-13).
export function schedule(c) {
  if (!c.EVENTS.length) return `<h1 class="page-title">Schedule</h1>\n<p class="coming">The schedule will be posted here soon.</p>`;
  const days = c.EVENTS.map((d, i) => `<section class="day"><h2 class="day-title">${esc(d.day)}</h2>
${DAY_RULE}
${d.items.map(e => `<article class="event">
<h3>${iconSvg(iconFor(e))}${esc(e.name)}</h3>
<p class="time">${esc(e.time)}</p>${e.venue ? `\n<p class="venue">${esc(e.venue)}</p>` : ""}${e.address ? `\n<p class="address">${esc(e.address)}</p>` : ""}${e.attire ? `\n<p class="attire">Attire: ${esc(e.attire)}</p>` : ""}${e.notes ? `\n<p>${rich(e.notes)}</p>` : ""}
</article>`).join("\n")}
${dayFrame(i)}</section>`).join("\n");
  return `<h1 class="page-title">Schedule</h1>\n${days}`;
}

// Guest Accommodation (WS-PG-4).
export function accommodation(c) {
  if (!c.ACCOMMODATION.length) return `<h1 class="page-title">Guest Accommodation</h1>\n<p class="coming">Details about where we’ll stay are coming soon.</p>`;
  return `<h1 class="page-title">Guest Accommodation</h1>\n${c.ACCOMMODATION.map(b => `<section class="block">
<h2 class="section-title villa-title">${esc(b.heading)}</h2>
${marker(`accommodation:${b.id || slug(b.name)}`)}
<p class="strong cinzel-line">${esc(b.name)}</p>${b.address ? `\n<p class="cinzel-line">${esc(b.address)}</p>` : ""}${b.text ? `\n<p>${rich(b.text)}</p>` : ""}${b.url ? `\n<p><a class="button" href="${esc(b.url)}" target="_blank" rel="noopener">View</a></p>` : ""}
</section>`).join("\n")}`;
}

// Wedding Party (WS-PG-5).
export function weddingParty(c) {
  return `<h1 class="page-title">Wedding Party</h1>
<ul class="party-grid">
${c.WEDDING_PARTY.map(p => `<li>${marker(`party:${p.id || slug(p.name)}`)}<span class="person">${esc(p.name)}</span><span class="role">${esc(p.role)}</span></li>`).join("\n")}
</ul>`;
}

// Vendors (WS-PG-15): one block per vendor with its photo, type, name, description and Instagram link.
export function vendors(c) {
  if (!c.VENDORS.length) return `<h1 class="page-title">Vendors</h1>\n<p class="coming">The people behind our celebration will be listed here soon.</p>`;
  return `<h1 class="page-title">Vendors</h1>
<p class="intro">The talented people bringing every detail of our celebration to life.</p>
<ul class="vendor-list">
${c.VENDORS.map(v => `<li class="vendor">${marker(`vendor:${v.id || slug(v.name)}`)}
<p class="vendor-type">${esc(v.type)}</p>
<h2 class="vendor-name">${esc(v.name)}</h2>${v.description ? `\n<p>${rich(v.description)}</p>` : ""}${v.instagram ? `\n<p><a class="button small" href="https://www.instagram.com/${esc(v.instagram)}/" target="_blank" rel="noopener">Instagram @${esc(v.instagram)}</a></p>` : ""}</li>`).join("\n")}
</ul>`;
}

// The attire lines of one entry.
const attireLines = a => a.line ? `<p>${esc(a.line)}</p>` : `<p><strong>Ladies:</strong> ${esc(a.ladies || "")}</p>\n<p><strong>Gentlemen:</strong> ${esc(a.gentlemen || "")}</p>`;

// Wedding Attire (WS-PG-6).
export function attire(c) {
  if (!c.ATTIRE.length) return `<h1 class="page-title">Wedding Attire</h1>\n<p class="coming">What to wear will be posted here soon.</p>`;
  return `<h1 class="page-title">Wedding Attire</h1>
${c.ATTIRE.map(a => `<section class="block"><h2 class="section-title attire-title">${esc(a.event)}</h2>\n${marker(`attire:${a.id || slug(a.event)}`)}\n${a.look ? `<p class="strong">${esc(a.look)}</p>\n` : ""}${attireLines(a)}</section>`).join("\n")}
${marker("attire-note")}`;
}

// Things To Do (WS-PG-7).
export function thingsToDo(c) {
  if (!c.THINGS_TO_DO.length) return `<h1 class="page-title">Things To Do</h1>\n${marker("map")}\n<p class="coming">Ideas for your trip will be posted here soon.</p>`;
  return `<h1 class="page-title">Things To Do</h1>
${marker("map")}
<ol class="places">
${c.THINGS_TO_DO.map(t => `<li><h2>${esc(t.name)}</h2>
<p>${esc(t.blurb)}</p>
<p><strong>Main Attractions:</strong> ${esc(t.attractions)}</p>${t.url ? `\n<p><a class="button small" href="${esc(t.url)}" target="_blank" rel="noopener">View</a></p>` : ""}</li>`).join("\n")}
</ol>`;
}

// The dress-code list (WS-PG-8) built from the attire content: a line per event, as on the Wedding Attire page.
const dressList = c => c.ATTIRE.map(a => `<p><strong>${esc([a.date, a.event].filter(Boolean).join(" | "))}${a.look ? ` — ${esc(a.look)}` : ""}</strong><br>${
  a.line ? esc(a.line) : [a.ladies && `Ladies: ${esc(a.ladies)}`, a.gentlemen && `Gentlemen: ${esc(a.gentlemen)}`].filter(Boolean).join("<br>")}</p>`).join("\n");

// FAQs (WS-PG-8): collapsed details elements, so they open by click or keyboard even without scripts.
export function faqs(c) {
  if (!c.FAQS.length) return `<h1 class="page-title">FAQs</h1>\n<p class="coming">Answers to common questions will be posted here soon.</p>`;
  const part = (c, x) => typeof x === "string" ? `<p>${faqText(x)}</p>` : x.dress ? dressList(c) : "";
  const body = f => f.answer ? f.answer.map(x => part(c, x)).join("\n") : "<p>Answer coming soon.</p>";
  return `<h1 class="page-title">FAQs</h1>
<div class="faqs">
${c.FAQS.map(f => `<details id="${esc(f.id)}"><summary><h2>${esc(f.q)}</h2></summary>\n<div class="answer">${body(f)}</div></details>`).join("\n")}
</div>`;
}
