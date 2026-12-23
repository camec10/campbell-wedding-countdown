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

// WS-PG-3: the frame around each day, drawn to match Jenna's flowered-corner design (Dec 23): thin gold lines along the edges and, at each corner, a branch of
// outlined leaves and small five-petal flowers that runs a little way along the top and the side. Inline SVG, decorative, thin lines in one flat color (currentColor);
// the artwork is drawn here, so no image file is needed. The corner is drawn once in the top-left and mirrored for the other three.
const leafO = (x, y, deg, len) => { const w = len * .3, f = n => +n.toFixed(2); return `<g transform="translate(${f(x)} ${f(y)}) rotate(${deg})"><path d="M0 0C${f(len * .25)} ${f(-w)} ${f(len * .75)} ${f(-w)} ${len} 0C${f(len * .75)} ${f(w)} ${f(len * .25)} ${f(w)} 0 0Z"/><path d="M0 0H${f(len * .85)}" stroke-width=".4"/></g>`; };
const flowerO = (x, y, r = 1) => `<g transform="translate(${x} ${y}) scale(${r})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-3.1" rx="1.8" ry="2.7" transform="rotate(${a})"/>`).join("")}<circle r=".8"/></g>`;
const sprigCorner = (() => { let o = `<path d="M22 24C40 20 70 21 100 19S130 17 146 16"/><path d="M20 26C14 40 20 62 22 84S19 104 17 114"/><path d="M26 26C14 26 10 14 18 10C24 8 28 14 22 17"/>`;
  for (let k = 0; k < 5; k++) { const x = 50 + 22 * k, y = 22 - (x - 22) * .045, len = 16 - k * 1.2; o += leafO(x, y, k % 2 ? 32 : -32, len); }
  for (let k = 0; k < 3; k++) { const y = 56 + 20 * k, len = 15 - k * 1.5; o += leafO(20, y, 90 + (k % 2 ? 32 : -32), len); }
  o += leafO(146, 16, 0, 11) + leafO(17, 114, 90, 10) + leafO(36, 22, -40, 9) + leafO(22, 40, 130, 9);
  o += flowerO(46, 31) + flowerO(30, 50) + flowerO(88, 30, .85) + flowerO(30, 82, .85);
  return `<g class="sprig">${o}</g>`; })();
function dayFrame() {
  const at = (x, y, sx, sy) => `<svg x="${x}" y="${y}" overflow="visible"><g transform="scale(${sx} ${sy})">${sprigCorner}</g></svg>`;
  return `<svg class="day-frame" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width=".6" stroke-linecap="round" stroke-linejoin="round">`
    + at(0, 0, 1, 1) + at("100%", 0, -1, 1) + at(0, "100%", 1, -1) + at("100%", "100%", -1, -1) + `</svg>`;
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
${dayFrame()}</section>`).join("\n");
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
