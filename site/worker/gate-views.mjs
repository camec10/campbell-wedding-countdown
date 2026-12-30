// HTML for the guest passcode page (WS-GT-1, WS-GT-2) and the admin Passcode screen (WS-GT-6). Pure functions returning page bodies.
import { esc } from "./layout.mjs";
import { PASSCODE_MIN, PASSCODE_MAX } from "./gate.mjs";
import { whenLabel } from "./responses.mjs";
import { countdownHtml } from "../render.mjs";
import { HOME } from "../content/site.mjs";

// The page every guest sees first. Works without scripts (a plain form post to /api/unlock).
// `crest` is the alt text of the uploaded wedding crest (WS-PH-11), or "" when none is uploaded: the page then looks as before.
export function unlockPage({ error = "", closed = false, next = "/rsvp", crest = "" } = {}) {
  if (closed) return `<h1 class="page-title">Coming soon</h1>
<p class="lead">Our wedding website isn’t open yet. Please check back soon.</p>`;
  return `${crest ? `<img class="crest" src="/api/crest" alt="${esc(crest)}">\n` : ""}<h1 class="page-title">Welcome</h1>
${error ? `<p class="form-error unlock-error" role="alert">${esc(error)}</p>` : ""}<form class="rsvp-form unlock-form" method="post" action="/api/unlock">
<p class="lead">Please enter the passcode from your invitation to see our wedding website.</p>
<input type="hidden" name="next" value="${esc(next)}">
<p><label for="passcode">Passcode</label><br>
<input id="passcode" name="passcode" type="password" maxlength="200" required autocomplete="off" autocapitalize="none" spellcheck="false"></p>
<p><button class="button" type="submit">Submit</button></p>
</form>
${countdownHtml(HOME.countdownDate)}`;
}
// The wrong-passcode message.
export const WRONG = "That passcode isn’t right. Please try again.";
// The too-many-tries message.
export const slowDown = seconds => `Too many tries. Please wait about ${Math.max(1, Math.ceil(seconds / 60))} minute${seconds > 60 ? "s" : ""} and try again.`;

// The admin Passcode screen: says whether a passcode is set and takes a new one. The saved passcode is never shown.
export function passcodePage({ gate, bar, notice = "", error = "" }) {
  const status = gate.set ? `A passcode is set${gate.changedAt ? ` (changed ${esc(whenLabel(gate.changedAt))})` : ""}. Guests who enter it can see the site.`
    : "No passcode is set yet. Until you save one, guests see a “Coming soon” page and nobody gets in.";
  return `<h1 class="page-title">Passcode</h1>
${bar}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<p>${status}</p>
<form method="post" action="/api/admin/passcode" class="admin-form">
<p><label for="passcode">${gate.set ? "New passcode" : "Passcode"} (${PASSCODE_MIN} to ${PASSCODE_MAX} characters; capital letters and extra spaces don’t matter)</label><br>
<input id="passcode" name="passcode" type="text" maxlength="${PASSCODE_MAX + 20}" required autocomplete="off" spellcheck="false"></p>
<p class="hint">The passcode is saved scrambled and can’t be shown again, so keep a copy. Saving a new one signs every guest out until they enter it.</p>
<p><button class="button" type="submit">${gate.set ? "Change passcode" : "Save passcode"}</button></p>
</form>`;
}
