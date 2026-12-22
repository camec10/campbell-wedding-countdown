// HTML for the RSVP pages (WS-RS-1 to WS-RS-5, WS-RS-8). Pure functions returning page bodies.
// Every guest-supplied or guest-list value goes through esc(): it is text, never HTML (WS-SC-3).
import { esc } from "./layout.mjs";
import { CELEBRATION } from "../content/site.mjs";

export const DIETARY_MAX = 800;
const NOT_FOUND = "If none of these are you, please reach out to the couple to see exactly how they entered your details.";

// Step 1: the name form. Works without scripts (a plain form post to /api/lookup).
export function lookupStep({ error = "", message = "" } = {}) {
  return `<h1 class="page-title">RSVP</h1>
${message ? `<p class="notice">${esc(message)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<form class="rsvp-form" method="post" action="/api/lookup">
<p class="lead">Please enter the first and last name of one member of your party</p>
<p class="hint">Ex. Sarah Fortune, not The Fortune Family or Dr. &amp; Mr. Fortune</p>
<p class="hint">You and your family are answered together on the next page. Type your name exactly as printed on the invitation.</p>
<p><label for="name">First and last name</label><br>
<input id="name" name="name" type="text" maxlength="100" required autocomplete="off" autocapitalize="words" spellcheck="false"></p>
<p><button class="button" type="submit">Continue</button></p>
</form>`;
}

// Step 1 result for a found party: the names stacked and a Select button.
export function lookupFound(names) {
  return `<h1 class="page-title">RSVP</h1>
<p class="lead">Select your info below or try searching again</p>
<ul class="party-names">${names.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
<p><a class="button" href="/api/rsvp">Select</a></p>
<p><a href="/rsvp">Search again</a></p>`;
}

// Step 1 again, with the not-found message (same for no match and for several matches).
export const lookupNotFound = () => lookupStep({ message: NOT_FOUND });
// Step 1 again, with a message that lookups are paused for a while.
export const lookupSlowDown = seconds => lookupStep({ error: `Too many tries. Please wait about ${Math.max(1, Math.ceil(seconds / 60))} minute${seconds > 60 ? "s" : ""} and try again.` });

// The card that says the answer covers the whole celebration (WS-RS-2).
function celebrationCard(days = []) {
  const events = days.map(day => `<h3>${esc(day.day)}</h3><ul>${day.items.map(e => `<li>${esc(e.time)} · ${esc(e.name)}</li>`).join("")}</ul>`).join("");
  return `<section class="card" aria-labelledby="whole-stay">
<h2 id="whole-stay">Your RSVP covers the whole celebration, ${esc(CELEBRATION.dates)}</h2>
<p>${esc(CELEBRATION.place)}</p>${events}
</section>`;
}

// The closed message (WS-RS-5): the contact lines from the admin settings, or a link to the FAQs until some are saved.
const closedNotice = (closedOn, contactLines = []) => contactLines.length
  ? `<p class="notice">RSVPs closed on ${esc(closedOn)}. To make a change, please contact us:<br>${contactLines.map(esc).join("<br>")}</p>`
  : `<p class="notice">RSVPs closed on ${esc(closedOn)}. To make a change, please contact us (you will find how on the <a href="/faqs">FAQs</a> page).</p>`;

const forgetForm = `<form method="post" action="/api/rsvp/forget"><button class="link-button" type="submit">Not you? Search again</button></form>`;

// The answer form. guests: [{ id, name }]; answers: { [guestId]: true|false }; error shown above the form.
export function answerForm({ guests, answers = {}, dietary = "", error = "", deadlineText = "", days = [] }) {
  const rows = guests.map(g => {
    const a = answers[g.id];
    return `<fieldset class="guest">
<legend>${esc(g.name)} <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></legend>
<label><input type="radio" name="g${g.id}" value="yes" required${a === true ? " checked" : ""}> Will attend</label>
<label><input type="radio" name="g${g.id}" value="no" required${a === false ? " checked" : ""}> Will not attend</label>
</fieldset>`;
  }).join("\n");
  return `<h1 class="page-title">RSVP</h1>
${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}${celebrationCard(days)}
${deadlineText ? `<p class="hint">${esc(deadlineText)}</p>` : ""}<form class="rsvp-form" method="post" action="/api/rsvp">
${rows}
<section class="shaded" aria-labelledby="couple-asks">
<h2 id="couple-asks">The couple would like to know…</h2>
<p><label for="dietary">Do you have any dietary restrictions? (Optional)</label></p>
<textarea id="dietary" name="dietary" rows="4" maxlength="${DIETARY_MAX}">${esc(dietary)}</textarea>
<p class="counter"><span id="dietary-count" data-max="${DIETARY_MAX}">${[...dietary].length}/${DIETARY_MAX}</span></p>
</section>
<p><button class="button" type="submit">Submit</button></p>
</form>
${forgetForm}`;
}

// "Your RSVP Response" (WS-RS-4). canEdit: false after the deadline (WS-RS-5).
export function summary({ guests, answers, dietary = "", canEdit, closedOn = "", contactLines = [], justSaved = false, days = [] }) {
  const mark = (g) => answers[g.id] === true
    ? `<span class="status yes"><span aria-hidden="true">✓</span> Will Attend</span>`
    : answers[g.id] === false
      ? `<span class="status no"><span aria-hidden="true">✕</span> Will Not Attend</span>`
      : `<span class="status none">No answer yet</span>`; // a guest added after the party answered
  const rows = guests.map(g => `<li class="answer"><span class="name">${esc(g.name)}</span> ${mark(g)}</li>`).join("\n");
  const action = canEdit
    ? `<p><a class="button" href="/api/rsvp/edit">Edit RSVP</a></p>`
    : closedNotice(closedOn, contactLines);
  return `<h1 class="page-title">Your RSVP Response</h1>
${justSaved ? `<p class="notice" role="status">Thank you! Your RSVP is saved.</p>` : ""}${celebrationCard(days)}
<ul class="answers">
${rows}
</ul>
${dietary ? `<p class="dietary"><strong>Dietary restrictions:</strong> ${esc(dietary)}</p>` : ""}${action}
${forgetForm}`;
}

// A party that never answered, after the deadline.
export const closedNoAnswer = (closedOn, contactLines = []) => `<h1 class="page-title">RSVP</h1>
${closedNotice(closedOn, contactLines)}
${forgetForm}`;
