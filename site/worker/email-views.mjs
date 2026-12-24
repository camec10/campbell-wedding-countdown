// The admin Emails screen (WS-AD-10): the couple's notice addresses, the wording of the confirmation, a preview and a test button.
import { esc } from "./layout.mjs";
import { bar } from "./admin-views.mjs";
import { DEFAULT_WORDING, WORDING_MAX, NOTIFY_MAX, LIMITS } from "./email.mjs";

// The Emails screen. cfg: { wording, notify, replyTo, saved }; preview: { subject, text }; typed: the form as typed after a refusal.
export function emailsPage({ cfg, preview, sending, notice = "", error = "", typed = null }) {
  const v = (k, fallback) => typed ? String(typed[k] ?? "") : fallback;
  const area = (k, label, rows, hint) => `<p><label for="${k}">${label}</label><br><textarea id="${k}" name="${k}" rows="${rows}" maxlength="${WORDING_MAX}" placeholder="${esc(DEFAULT_WORDING[k])}">${esc(v(k, cfg.saved[k] || DEFAULT_WORDING[k]))}</textarea><span class="wording-foot"><span class="hint">${hint}</span> <button class="button small" type="submit" name="reset" value="${k}" formnovalidate>Reset to standard</button></span></p>`;
  return `<h1 class="page-title">Emails</h1>
${bar("emails")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<p class="${sending ? "notice" : "form-error"}" role="status">${sending ? "Sending is switched on: guests get a confirmation when they sign up or change their answers." : "Sending is not switched on yet (the email key has not been added to the Worker), so no email goes out. Sign-ups are saved either way."}</p>
<form method="post" action="/api/admin/emails" class="admin-form">
<p><label for="notify">Addresses that get a notice when a party signs up or changes (one per line, up to ${NOTIFY_MAX})</label><br>
<textarea id="notify" name="notify" rows="3">${esc(v("notify", cfg.notify.join("\n")))}</textarea><br><span class="hint">A notice lists the guests’ names and what changed. It never includes dietary notes or a guest’s email address, and one party sends at most one notice in 10 minutes.</span></p>
<p><label for="reply_to">Reply-to address (optional: where a guest’s reply goes)</label><br><input id="reply_to" name="reply_to" type="email" maxlength="200" value="${esc(v("reply_to", cfg.replyTo))}"></p>
<h2>Wording of the confirmation</h2>
<p class="hint">Each box starts with the standard wording, so change a word or two in place. Reset to standard puts the standard wording back in that box (press Save emails to keep it). You can write <code>{{deadline}}</code> for the RSVP deadline date and <code>{{link}}</code> for the address of the RSVP page. The guest list and the line about ignoring the email if it was not them are added automatically.</p>
${area("intro", "Opening", 3, "Comes before the list of guests.")}
${area("closing", "After the list", 4, "Comes after the list of guests.")}
${area("signoff", "Sign-off", 2, "The last lines, such as your names.")}
<p><button class="button" type="submit">Save emails</button></p>
</form>
<h2>Preview</h2>
<p class="hint">Made-up guests. Subject: ${esc(preview.subject)}</p>
<pre class="email-preview">${esc(preview.text)}</pre>
<form method="post" action="/api/admin/emails/test" class="admin-form"><p><button class="button small" type="submit"${sending ? "" : " disabled"}>Send this test to my own address</button> <span class="hint">Goes only to the address you are signed in with, at most ${LIMITS.testDay} a day.</span></p></form>`;
}
