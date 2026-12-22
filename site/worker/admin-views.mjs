// HTML for the admin pages (WS-AD-1 to WS-AD-3). Pure functions returning page bodies.
// Every name, spelling and note goes through esc(): it is text, never HTML (WS-SC-3).
import { esc } from "./layout.mjs";
import { whenLabel, nudgeNames, MAX_REOPEN_DAYS } from "./responses.mjs";

// Fixed notices shown after an action (never text taken from the address bar).
export const NOTICES = { added: "Party added.", saved: "Party saved.", deleted: "Party deleted.", imported: "Parties added.",
  reopened: "Party reopened.", closed: "Party closed again.", settings: "Settings saved.", passcode: "Passcode saved.", details: "Saved.", imported_details: "Details imported." };

// The line-per-guest text of a party, as shown in its text box ("Name | alternate spelling").
const partyText = p => p.guests.map(g => [g.name, ...g.spellings].join(" | ")).join("\n");

// Top bar linking the admin screens.
export const bar = current => `<nav class="admin-bar" aria-label="Admin">${[["guests", "Guests"], ["responses", "Responses"], ["details", "Site details"], ["settings", "Settings"], ["passcode", "Passcode"]].map(([k, t]) =>
  `<a href="/api/admin/${k}"${current === k ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;

// The Guests screen: add form, import link, export link and one editable row per party.
export function guestsPage({ parties, notice = "", error = "", draft = {} }) {
  const rows = parties.map((p, i) => `<li class="admin-party">
<form method="post" action="/api/admin/guests/update">
<input type="hidden" name="id" value="${esc(p.id)}">
<label for="names-${i}" class="sr-only">Names in party ${i + 1}, one per line</label>
<textarea id="names-${i}" name="names" rows="${Math.max(2, p.guests.length + 1)}" maxlength="3000">${esc(partyText(p))}</textarea>
<label for="note-${i}" class="sr-only">Note for the couple, party ${i + 1}</label>
<input id="note-${i}" name="note" type="text" maxlength="500" value="${esc(p.note)}" placeholder="Note (only you see this)">
<button class="button small" type="submit">Save</button>
</form>
<form method="post" action="/api/admin/guests/delete" class="delete-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<button class="link-button danger" type="submit" data-confirm="Delete this party and its RSVP answers?">Delete</button>
</form>
</li>`).join("\n");
  return `<h1 class="page-title">Guests</h1>
${bar("guests")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<p class="hint">${parties.length} part${parties.length === 1 ? "y" : "ies"}, ${parties.reduce((n, p) => n + p.guests.length, 0)} people. One name per line, children included. Add alternate spellings after a bar, like <code>Jonathan Smith | Jon Smith</code>; guests can type any of them.</p>
<section class="admin-add" aria-labelledby="add-title">
<h2 id="add-title">Add a party</h2>
<form method="post" action="/api/admin/guests/add" class="admin-form">
<p><label for="new-names">Names, one per line</label><br><textarea id="new-names" name="names" rows="4" maxlength="3000" required>${esc(draft.names ?? "")}</textarea></p>
<p><label for="new-note">Note (optional, only you see it)</label><br><input id="new-note" name="note" type="text" maxlength="500" value="${esc(draft.note ?? "")}"></p>
<p><button class="button" type="submit">Add party</button></p>
</form>
</section>
<p class="admin-links"><a href="/api/admin/guests/import">Paste from a spreadsheet or choose a CSV file</a> · <a href="/api/admin/guests.csv">Export to CSV</a></p>
<ul class="admin-parties">
${rows || '<li class="hint">No parties yet. Add yourselves first.</li>'}
</ul>`;
}

// The import screen: a text box for pasted rows (a chosen CSV file is read into it by admin.js).
export function importPage({ text = "", error = "" } = {}) {
  return `<h1 class="page-title">Import guests</h1>
${bar("guests")}
${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<form method="post" action="/api/admin/guests/import/preview" class="admin-form">
<p class="hint">One party per row; names separated by commas (or by tabs when pasted from a spreadsheet). Put alternate spellings after a bar, and a note in a cell that starts with <code>note:</code>. Nothing is saved until you confirm the preview.</p>
<p><label for="csv-file">Choose a CSV file</label><br><input id="csv-file" type="file" accept=".csv,.tsv,.txt,text/csv,text/plain"></p>
<p><label for="rows">Or paste the rows here</label><br><textarea id="rows" name="rows" rows="12" maxlength="100000" required>${esc(text)}</textarea></p>
<p><button class="button" type="submit">Preview</button> <a href="/api/admin/guests">Cancel</a></p>
</form>`;
}

// The preview: each row as parsed, with a clear error for rows that don't fit. Confirm only if every row is fine.
export function importPreview({ text, rows, error = "" }) {
  const bad = rows.filter(r => r.error);
  const table = rows.map(r => r.error
    ? `<tr class="row-error"><td>${r.row}</td><td colspan="2">Cannot use this row: ${esc(r.error)}</td></tr>`
    : `<tr><td>${r.row}</td><td>${r.guests.map(g => esc([g.name, ...g.spellings].join(" | "))).join("<br>")}</td><td>${esc(r.note)}</td></tr>`).join("\n");
  return `<h1 class="page-title">Check before adding</h1>
${bar("guests")}
${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<p class="hint">${rows.length} row${rows.length === 1 ? "" : "s"}${bad.length ? `, ${bad.length} that cannot be added` : ", all fine"}.</p>
<table class="admin-table"><thead><tr><th>Row</th><th>People</th><th>Note</th></tr></thead><tbody>
${table}
</tbody></table>
<form method="post" action="/api/admin/guests/import/confirm" class="admin-form">
<textarea name="rows" hidden>${esc(text)}</textarea>
${bad.length || !rows.length ? "" : `<p><button class="button" type="submit">Add ${rows.length} part${rows.length === 1 ? "y" : "ies"}</button></p>`}
<p><a href="/api/admin/guests/import">Go back and fix the rows</a></p>
</form>`;
}

// A bare message page (not signed in, not set up, not found).
export const messagePage = (title, text) => `<h1 class="page-title">${esc(title)}</h1><p>${esc(text)}</p>`;

// The status word for one guest's answer.
const answerText = a => a === true ? "Attending" : a === false ? "Not attending" : "No reply";

// The Responses screen (WS-AD-3): totals, a table of parties, dietary answers, the no-reply filter with a nudge list.
export function responsesPage({ overview, nudge, deadlineLabel, filter = "", notice = "", error = "" }) {
  const { parties, totals: t } = overview;
  const shown = filter === "noreply" ? parties.filter(p => !p.replied) : parties;
  const rows = shown.map(p => {
    const open = p.reopenedUntil ? `<br><span class="hint">Reopened until ${esc(whenLabel(p.reopenedUntil))}</span>` : "";
    return `<tr${!p.replied && nudge ? ' class="nudge"' : ""}>
<td>${p.guests.map(g => `${esc(g.name)}: <span class="status ${g.attending === true ? "yes" : g.attending === false ? "no" : "none"}">${answerText(g.attending)}</span>`).join("<br>")}${open}</td>
<td>${esc(p.dietary)}</td>
<td>${p.replied ? esc(whenLabel(p.updatedAt)) : "No reply"}</td>
<td><form method="post" action="/api/admin/responses/reopen" class="reopen-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<label>Days <input name="days" type="number" min="0" max="${MAX_REOPEN_DAYS}" value="7" required></label>
<button class="button small" type="submit">Reopen</button></form></td>
</tr>`;
  }).join("\n");
  const names = nudgeNames(parties);
  return `<h1 class="page-title">Responses</h1>
${bar("responses")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<dl class="totals">
<div><dt>Attending</dt><dd>${t.attending}</dd></div><div><dt>Not attending</dt><dd>${t.notAttending}</dd></div><div><dt>No reply</dt><dd>${t.noReply}</dd></div>
<div><dt>Parties replied</dt><dd>${t.partiesReplied} of ${t.parties}</dd></div>
</dl>
<p class="hint">The RSVP deadline is ${esc(deadlineLabel)} (change it in Settings). Reopen lets one party answer or edit for that many days; 0 closes it again.</p>
${nudge && t.partiesNoReply ? `<section class="nudge-box" aria-labelledby="nudge-title"><h2 id="nudge-title">${t.partiesNoReply} part${t.partiesNoReply === 1 ? "y has" : "ies have"} not replied, and the deadline is close</h2>
<p><label for="nudge-names">Names for a nudge text</label><br><textarea id="nudge-names" readonly rows="${Math.min(10, t.partiesNoReply + 1)}">${esc(names)}</textarea></p>
<p><button class="button small" type="button" data-copy="nudge-names" hidden>Copy names</button></p></section>` : ""}
<p class="admin-links">${filter === "noreply" ? `<a href="/api/admin/responses">Show everyone</a>` : `<a href="/api/admin/responses?filter=noreply">Show only parties that have not replied</a>`} · <a href="/api/admin/responses.csv">Download CSV</a></p>
${!nudge && filter === "noreply" && t.partiesNoReply ? `<p><label for="nudge-names">Names of parties that have not replied</label><br><textarea id="nudge-names" readonly rows="${Math.min(10, t.partiesNoReply + 1)}">${esc(names)}</textarea></p>
<p><button class="button small" type="button" data-copy="nudge-names" hidden>Copy names</button></p>` : ""}
<table class="admin-table"><thead><tr><th>Party</th><th>Dietary</th><th>Last change</th><th>Reopen</th></tr></thead><tbody>
${rows || '<tr><td colspan="4">Nobody to show.</td></tr>'}
</tbody></table>`;
}

// The Settings screen (WS-AD-4): the RSVP deadline and the contact lines shown when RSVPs are closed.
export function settingsPage({ deadline, contactLines, notice = "", error = "" }) {
  return `<h1 class="page-title">Settings</h1>
${bar("settings")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<form method="post" action="/api/admin/settings" class="admin-form">
<p><label for="deadline">RSVP deadline (answers close at 11:59 pm US Eastern that day)</label><br><input id="deadline" name="deadline" type="date" value="${esc(deadline)}" required></p>
<p><label for="contact">Contact lines shown to guests once RSVPs are closed (one per line, up to 5, for example a phone number or an email)</label><br>
<textarea id="contact" name="contact" rows="5" maxlength="1200">${esc(contactLines.join("\n"))}</textarea></p>
<p><button class="button" type="submit">Save settings</button></p>
</form>`;
}
