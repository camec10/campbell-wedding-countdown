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

// WS-PG-3: the one gold line under each day heading, drawn from Jenna's design: a thin straight line with a fleur-de-lis pointing outward at each end,
// joined by a small collar of two rounded bands. Inline SVG, decorative; the gold gradient is defined once, in the first one.
const DAY_RULE_FIRST = `<svg class="day-rule" viewBox="0 0 330 32" width="330" height="32" aria-hidden="true" focusable="false"><defs><linearGradient id="day-gold" gradientUnits="userSpaceOnUse" x1="0" y1="95" x2="0" y2="720"><stop offset="0" stop-color="#D9BF63"/><stop offset=".5" stop-color="#BD963A"/><stop offset="1" stop-color="#D9BF63"/></linearGradient></defs><rect x="32.8" y="15.3" width="264.4" height="1.4" fill="#C9A646"/><g transform="translate(-3.32 -1.86) scale(0.0441)"><g fill="url(#day-gold)"><path d="M98 405C165 378 235 312 310 312C400 312 530 372 650 388L650 422C530 438 400 498 310 498C235 498 165 432 98 405Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z" transform="translate(0 810) scale(1 -1)"/><rect x="672" y="300" width="72" height="212" rx="36"/><rect x="765" y="342" width="55" height="128" rx="27"/></g></g><g transform="translate(330 0) scale(-1 1)"><g transform="translate(-3.32 -1.86) scale(0.0441)"><g fill="url(#day-gold)"><path d="M98 405C165 378 235 312 310 312C400 312 530 372 650 388L650 422C530 438 400 498 310 498C235 498 165 432 98 405Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z" transform="translate(0 810) scale(1 -1)"/><rect x="672" y="300" width="72" height="212" rx="36"/><rect x="765" y="342" width="55" height="128" rx="27"/></g></g></g></svg>`;
const DAY_RULE = `<svg class="day-rule" viewBox="0 0 330 32" width="330" height="32" aria-hidden="true" focusable="false"><rect x="32.8" y="15.3" width="264.4" height="1.4" fill="#C9A646"/><g transform="translate(-3.32 -1.86) scale(0.0441)"><g fill="url(#day-gold)"><path d="M98 405C165 378 235 312 310 312C400 312 530 372 650 388L650 422C530 438 400 498 310 498C235 498 165 432 98 405Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z" transform="translate(0 810) scale(1 -1)"/><rect x="672" y="300" width="72" height="212" rx="36"/><rect x="765" y="342" width="55" height="128" rx="27"/></g></g><g transform="translate(330 0) scale(-1 1)"><g transform="translate(-3.32 -1.86) scale(0.0441)"><g fill="url(#day-gold)"><path d="M98 405C165 378 235 312 310 312C400 312 530 372 650 388L650 422C530 438 400 498 310 498C235 498 165 432 98 405Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z"/><path d="M650 368C570 362 497 332 447 287C405 249 380 212 380 168C380 120 425 92 485 92C545 92 580 130 580 182C580 205 568 224 550 225C546 225 541 222 541 217C541 190 528 157 500 157C478 157 469 183 471 213C478 272 540 335 650 343Z" transform="translate(0 810) scale(1 -1)"/><rect x="672" y="300" width="72" height="212" rx="36"/><rect x="765" y="342" width="55" height="128" rx="27"/></g></g></g></svg>`;

// Schedule (WS-PG-3): each event has a thin black-and-white icon above its name (WS-PG-13).
export function schedule(c) {
  if (!c.EVENTS.length) return `<h1 class="page-title">Schedule</h1>\n<p class="coming">The schedule will be posted here soon.</p>`;
  const days = c.EVENTS.map((d, i) => `<section class="day"><h2 class="day-title">${esc(d.day)}</h2>
${i ? DAY_RULE : DAY_RULE_FIRST}
${d.items.map(e => `<article class="event">
<h3>${iconSvg(iconFor(e))}${esc(e.name)}</h3>
<p class="time">${esc(e.time)}</p>${e.venue ? `\n<p class="venue">${esc(e.venue)}</p>` : ""}${e.address ? `\n<p class="address">${esc(e.address)}</p>` : ""}${e.attire ? `\n<p class="attire">Attire: ${esc(e.attire)}</p>` : ""}${e.notes ? `\n<p>${rich(e.notes)}</p>` : ""}
</article>`).join("\n")}</section>`).join("\n");
  return `<h1 class="page-title">Schedule</h1>\n${days}`;
}

// Guest Accommodation (WS-PG-4).
export function accommodation(c) {
  if (!c.ACCOMMODATION.length) return `<h1 class="page-title">Guest Accommodation</h1>\n<p class="coming">Details about where we’ll stay are coming soon.</p>`;
  return `<h1 class="page-title">Guest Accommodation</h1>\n${c.ACCOMMODATION.map(b => `<section class="block">
<h2 class="section-title">${esc(b.heading)}</h2>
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
<p class="intro">The people who are making our celebration what it is.</p>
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
