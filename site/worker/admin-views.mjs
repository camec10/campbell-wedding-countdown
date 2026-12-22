// HTML for the admin pages (WS-AD-1 to WS-AD-3). Pure functions returning page bodies.
// Every name, spelling and note goes through esc(): it is text, never HTML (WS-SC-3).
import { esc } from "./layout.mjs";

// Fixed notices shown after an action (never text taken from the address bar).
export const NOTICES = { added: "Party added.", saved: "Party saved.", deleted: "Party deleted.", imported: "Parties added." };

// The line-per-guest text of a party, as shown in its text box ("Name | alternate spelling").
const partyText = p => p.guests.map(g => [g.name, ...g.spellings].join(" | ")).join("\n");

// Top bar linking the admin screens.
const bar = current => `<nav class="admin-bar" aria-label="Admin"><a href="/api/admin/guests"${current === "guests" ? ' aria-current="page"' : ""}>Guests</a></nav>`;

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
