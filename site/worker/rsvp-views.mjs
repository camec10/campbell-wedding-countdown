// HTML for the RSVP pages (WS-RS-1 to WS-RS-5, WS-RS-8). Pure functions returning page bodies.
// Every guest-supplied value goes through esc(): it is text, never HTML (WS-SC-3).
import { esc } from "./layout.mjs";
import { CELEBRATION } from "../content/site.mjs";
import { realNote, STEAK_CHOICES, steakLabel, shuttleLabel, maskEmail, DIETARY_MAX, MAX_GUESTS, SHUTTLE_DATE } from "./rsvp.mjs";

const NOT_FOUND = "We could not find exactly one party for that. Try the party’s email address, or a different guest’s full name. If you have not signed up yet, register your party instead.";

// Step 1: register a new party, or find one that is already registered. Works without scripts (plain links and a form post).
export function lookupStep({ error = "", message = "" } = {}) {
  return `<h1 class="page-title">RSVP</h1>
${message ? `<p class="notice">${esc(message)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<section class="rsvp-form" aria-labelledby="register-title">
<h2 id="register-title" class="step-title">New here?</h2>
<p class="lead">Register your party: list everyone in your party, say whether the party is attending and, if it is, whether you would like the group shuttle and each guest’s steak temperature and whether they have dietary restrictions. Give one email address for the party.</p>
<p><a class="button" href="/api/rsvp/new">Register your party</a></p>
</section>
<form class="rsvp-form" method="post" action="/api/lookup" aria-labelledby="find-title">
<h2 id="find-title" class="step-title">Already registered?</h2>
<p class="lead">Find your party again to see or change it</p>
<p class="lead">Enter the full name of any guest in your party, or the party’s email address.</p>
<p><label for="query">Guest name or party email</label><br>
<input id="query" name="query" type="text" maxlength="200" required autocomplete="off" autocapitalize="off" spellcheck="false"></p>
<p><button class="button" type="submit">Find my party</button></p>
</form>`;
}

// Step 1 result for a found party: the names stacked and a Select button.
export function lookupFound(names) {
  return `<h1 class="page-title">RSVP</h1>
<p class="lead">Select your party below or try searching again</p>
<ul class="party-names">${names.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
<p><a class="button" href="/api/rsvp">Select</a></p>
<p><a href="/rsvp">Search again</a></p>`;
}

// Step 1 again, with the not-found message (same for no match and for several matches).
export const lookupNotFound = () => lookupStep({ message: NOT_FOUND });
// Step 1 again, with a message that lookups are paused for a while.
export const lookupSlowDown = seconds => lookupStep({ error: `Too many tries. Please wait about ${Math.max(1, Math.ceil(seconds / 60))} minute${seconds > 60 ? "s" : ""} and try again.` });

// The card that says the registration covers the whole celebration (WS-RS-2).
function celebrationCard(days = []) {
  const events = days.map(day => `<h3>${esc(day.day)}</h3><ul>${day.items.map(e => `<li>${esc(e.time)} · ${esc(e.name)}</li>`).join("")}</ul>`).join("");
  return `<section class="card" aria-labelledby="whole-stay">
<h2 id="whole-stay">Registering covers the whole celebration, ${esc(CELEBRATION.dates)}</h2>
<p>${esc(CELEBRATION.place)}</p>${events}
</section>`;
}

// The closed message (WS-RS-5): the contact lines from the admin settings, or a link to the FAQs until some are saved.
const closedNotice = (closedOn, contactLines = []) => contactLines.length
  ? `<p class="notice">RSVPs closed on ${esc(closedOn)}. To make a change, please contact us:<br>${contactLines.map(esc).join("<br>")}</p>`
  : `<p class="notice">RSVPs closed on ${esc(closedOn)}. To make a change, please contact us (you will find how on the <a href="/faqs">FAQs</a> page).</p>`;

const forgetForm = `<form method="post" action="/api/rsvp/forget"><button class="link-button" type="submit">Not you? Search again</button></form>`;

// The sign-up form. action: where it posts; email: the address on file (shown masked, never filled in);
// guests: [{ id, name, dietary, steak }]; typedEmail: what was typed before an error; error shown above the form.
export function partyForm({ action, email = "", typedEmail = "", attending = "", shuttle = "", guests, error = "", days = [] }) {
  const rows = guests.map((g, i) => {
  // A saved guest starts on Yes only with a real note; a posted form keeps what was chosen.
  const note = realNote(g.dietary), yes = g.restrict === "yes" || (!g.restrict && note !== ""), no = g.restrict === "no" || (!g.restrict && g.id !== "" && g.id !== undefined && note === "");
  return `<fieldset class="guest">
<legend>Guest ${i + 1}</legend>
<input type="hidden" name="i${i}" value="${esc(g.id ?? "")}">
<p><label for="n${i}">Name <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></label><br>
<input id="n${i}" name="n${i}" type="text" maxlength="100" required autocomplete="off" value="${esc(g.name ?? "")}"></p>
<div class="attend-extra">
<p><label for="s${i}">Preferred Steak Temperature <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></label><br>
<select id="s${i}" name="s${i}"><option value=""${STEAK_CHOICES.some(([k]) => k === g.steak) ? "" : " selected"}>Choose…</option>${STEAK_CHOICES.map(([k, t]) => `<option value="${k}"${g.steak === k ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></p>
<fieldset class="choice diet-choice${error.includes(`dietary restrictions`) && !g.restrict && !realNote(g.dietary) ? " needs-answer" : ""}"><legend>Any dietary restrictions? <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></legend>
<label><input type="radio" name="x${i}" value="yes"${yes ? " checked" : ""}> Yes</label>
<label><input type="radio" name="x${i}" value="no"${no ? " checked" : ""}> No</label></fieldset>
<p class="diet-note"><label for="d${i}">What are they? <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required when you choose Yes)</span></label><br>
<input id="d${i}" name="d${i}" type="text" maxlength="${DIETARY_MAX}" value="${esc(g.dietary ?? "")}"></p>
</div>
${guests.length > 1 ? `<p><button class="link-button" type="submit" name="remove" value="${i}" formnovalidate>Remove ${esc(g.name || `guest ${i + 1}`)}</button></p>` : ""}
</fieldset>`;
}).join("\n");
  return `<h1 class="page-title">${action === "/api/rsvp/new" ? "Register your party" : "Edit your RSVP"}</h1>
${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}${celebrationCard(days)}
<form class="rsvp-form" method="post" action="${esc(action)}">
<input type="hidden" name="count" value="${guests.length}">
<p><label for="email">Party email address <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></label><br>
<input id="email" name="email" type="email" maxlength="200" autocomplete="email" ${email ? `placeholder="${esc(maskEmail(email))} (leave blank to keep it)"` : "required"} value="${esc(typedEmail)}"></p>
<p class="hint">One address for the whole party. We will use it to send updates about the celebration, and you can use it to find your party again.</p>
<fieldset class="choice party-attending"><legend>Will your party be attending? <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></legend>
<label><input type="radio" name="attending" value="yes" required${attending === "yes" ? " checked" : ""}> Attending</label>
<label><input type="radio" name="attending" value="no"${attending === "no" ? " checked" : ""}> Not attending</label></fieldset>
${rows}
<fieldset class="choice shuttle-party${error.includes("group shuttle") ? " needs-answer" : ""}"><legend>Would your party be interested in a group shuttle to the villa on ${SHUTTLE_DATE}? <span class="req" aria-hidden="true">*</span><span class="sr-only"> (required)</span></legend>
<label><input type="radio" name="shuttle" value="yes"${shuttle === "yes" ? " checked" : ""}> Yes</label>
<label><input type="radio" name="shuttle" value="no"${shuttle === "no" ? " checked" : ""}> No</label>${error.includes("group shuttle") ? `<span class="field-error" role="alert">Please choose Yes or No.</span>` : ""}</fieldset>
${guests.length < MAX_GUESTS ? `<p><button class="button small" type="submit" name="add" value="1" formnovalidate>Add another guest</button></p>` : ""}
<p><button class="button" type="submit">Submit</button></p>
</form>
${action === "/api/rsvp/new" ? `<p><a href="/rsvp">Back</a></p>` : forgetForm}`;
}

// "Your RSVP Response" (WS-RS-4). canEdit: false after the deadline (WS-RS-5).
export function summary({ email, attending = "yes", shuttle = "", guests, canEdit, closedOn = "", contactLines = [], justSaved = false, days = [], emailing = false }) {
  const rows = guests.map(g => `<li class="answer"><span class="name">${esc(g.name)}</span> <span class="status yes">${attending === "no" ? "" : esc(steakLabel(g.steak) || "No steak choice yet")}</span>${g.dietary ? `<br><span class="dietary">Dietary restrictions: ${esc(g.dietary)}</span>` : ""}</li>`).join("\n");
  const action = canEdit
    ? `<p><a class="button" href="/api/rsvp/edit">Edit RSVP</a></p>`
    : closedNotice(closedOn, contactLines);
  return `<h1 class="page-title">Your RSVP Response</h1>
${justSaved ? `<p class="notice" role="status">Thank you! Your party is registered.${emailing && email ? ` We are emailing a confirmation to ${esc(maskEmail(email))}; if it does not arrive, please check your spam folder.` : ""}</p>` : ""}${celebrationCard(days)}
<p>${email ? `Party email: ${esc(maskEmail(email))}` : "No party email on file yet."}</p>
<p class="attending">${attending === "no" ? "Your party is not attending." : "Your party is attending."}</p>
<ul class="answers">
${rows}
</ul>
${shuttle ? `<p class="shuttle">Group shuttle to the villa on ${SHUTTLE_DATE}: ${shuttleLabel(shuttle)}</p>` : ""}
${action}
${forgetForm}`;
}

// A party that cannot sign up or change anything, after the deadline.
export const closedNoAnswer = (closedOn, contactLines = []) => `<h1 class="page-title">RSVP</h1>
${closedNotice(closedOn, contactLines)}
<p><a href="/rsvp">Back</a></p>`;
