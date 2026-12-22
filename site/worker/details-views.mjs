// The admin "Site details" screen (WS-AD-7): one form per section, each row a small group of boxes. Every value goes through esc() (WS-SC-3).
import { esc } from "./layout.mjs";
import { FIELDS, LIMITS, canAdd, ID_FROM, SECTIONS, VENDOR_TYPES } from "./details.mjs";
import { bar } from "./admin-views.mjs";
import { ICONS } from "../icons.mjs";

const TITLES = { events: "Schedule", accommodation: "Guest Accommodation", party: "Wedding Party", vendors: "Vendors", story: "Home: Love Story", faqs: "FAQs", attire: "Wedding Attire", things: "Things To Do" };
const ORDER = ["story", "events", "accommodation", "party", "vendors", "attire", "things", "faqs"];
const HINTS = {
  events: "One event per row. Days are made from the date and time (Italy time). Each event gets a thin black-and-white icon: leave Icon on Automatic to pick one from the name, choose one yourself, or choose No icon. Tick Remove to delete an event; press Add row for another one (an added row left empty is skipped when you save).",
  accommodation: "Each row is one block on the Guest Accommodation page.",
  party: "Shown in the order of the Order boxes (1 first). The couple first, then parents, then the rest.",
  vendors: "One vendor per row, shown in the order of the Order boxes (1 first). Rows with only a type are skipped, so the types below wait for a name. The Vendors page appears in the menu once one vendor is saved. Add each vendor’s photo on the Photos screen. Instagram can be @name or a link.",
  story: "The text under “Love Story” on the Home page. Leave it empty to hide the section.",
  faqs: "One row per question, in the order shown on the FAQs page. Add a row to add a question.",
  attire: "One row per event on the Wedding Attire page, in the order shown. Fill Ladies and Gentlemen, or just the single line.",
  things: "A ranked list: the first row is number 1 on the Things To Do page.",
};

// What guests see where an answer uses a placeholder, said under the box.
const PLACEHOLDERS = { dress: "the dress-code list from Wedding Attire", deadline: "the RSVP date from Settings", contact: "your contact details from Settings" };
const placeholderHelp = text => {
  const used = Object.keys(PLACEHOLDERS).filter(k => text.includes(`{{${k}}}`));
  return used.map(k => `<br><span class="hint">${esc(`{{${k}}}`)} shows ${PLACEHOLDERS[k]}.</span>`).join("");
};
// The formatting help, once at the top of a section that has long text, closed until opened.
const TIPS = `<details class="hint"><summary>Formatting tips</summary>
<ul>
<li>A blank line starts a new paragraph.</li>
<li>Put two stars around words to make them <strong>bold</strong>: ${esc("**Bring a jacket**")}.</li>
<li>To link to another page of this site, write the words in square brackets and the page in round brackets: ${esc("[see the schedule](/schedule)")}.</li>
<li>In an answer, a line with only ${esc("{{dress}}")} shows the dress-code list, only ${esc("{{deadline}}")} shows the RSVP date, and only ${esc("{{contact}}")} shows your contact details from Settings.</li>
</ul></details>`;
const TIPS_FOR = { story: true, faqs: true };

function row(section, n, r, hidden) {
  const boxes = FIELDS[section].map(([key, label, max, kind]) => {
    const id = `${section}-${n}-${key}`, v = r[key] ?? "";
    const input = key === "type" && section === "vendors" ? `<input id="${id}" name="${n}_${key}" type="text" maxlength="${max}" list="vendor-types" value="${esc(v)}">` : kind === "icon" ? `<select id="${id}" name="${n}_${key}"><option value=""${v ? "" : " selected"}>Automatic</option><option value="none"${v === "none" ? " selected" : ""}>No icon</option>${Object.entries(ICONS).map(([k, [label]]) => `<option value="${k}"${v === k ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>`
      : kind === "long" ? `<textarea id="${id}" name="${n}_${key}" rows="${max > 1000 ? 10 : 3}" maxlength="${max}">${esc(v)}</textarea>` : `<input id="${id}" name="${n}_${key}" type="text" maxlength="${max}" value="${esc(v)}">`;
    return `<p><label for="${id}">${esc(label)}</label><br>${input}${section === "faqs" && key === "answer" ? placeholderHelp(v) : ""}</p>`;
  }).join("\n");
  const order = section === "party" || section === "vendors" ? `<p><label for="party-${n}-order">Order</label><br><input id="party-${n}-order" name="${n}_order" type="text" inputmode="numeric" maxlength="3" size="3" value="${hidden ? "" : n + 1}"></p>` : "";
  const idField = ID_FROM[section] && r.id ? `<input type="hidden" name="${n}_id" value="${esc(r.id)}">` : "";
  const remove = hidden ? "" : `<p><label><input type="checkbox" name="${n}_remove" value="1"> Remove this row</label></p>`;
  return `<li class="admin-party"><fieldset><legend>${hidden ? "New" : `Row ${n + 1}`}</legend>\n${idField}${order}${boxes}\n${remove}</fieldset></li>`;
}

// `lists` are the saved rows; `typed` (section, rows, extra) replaces one section's rows after a refused save or an "Add row", and `extra` is how many blank rows to show.
export function detailsPage({ lists, notice = "", error = "", typed = null, importText = "", sections: shownSections = SECTIONS }) {
  const sections = ORDER.filter(s => shownSections.includes(s)).map(section => {
    const rows = typed?.section === section ? typed.rows : lists[section];
    const shown = rows.map((r, n) => row(section, n, r, false));
    // New vendor rows come with the types not used yet already filled in; they are skipped when saved without a name.
    const free = section === "vendors" ? VENDOR_TYPES.filter(t => !rows.some(r => r.type === t)) : [];
    free.forEach((type, i) => shown.push(row(section, rows.length + i, { type }, true)));
    const extra = typed?.section === section ? Math.min(typed.extra ?? 0, LIMITS[section] - rows.length) : 0;
    for (let i = 0; i < extra; i++) shown.push(row(section, rows.length + free.length + i, {}, true));
    const add = canAdd(section, rows.length + free.length + extra) ? ` <button class="button small" type="submit" name="add" value="1" formnovalidate>Add row</button>` : "";
    return `<section class="admin-add" aria-labelledby="d-${section}">
<h2 id="d-${section}">${TITLES[section]}</h2>
<p class="hint">${HINTS[section]}</p>
${TIPS_FOR[section] ? TIPS : ""}
<form method="post" action="/api/admin/details/${section}#d-${section}" class="admin-form">
${section === "vendors" ? `<datalist id="vendor-types">${VENDOR_TYPES.map(t => `<option value="${esc(t)}">`).join("")}</datalist>\n` : ""}<input type="hidden" name="extra" value="${extra}">
<ul class="admin-parties">\n${shown.join("\n") || '<li class="hint">Nothing here yet.</li>'}\n</ul>
<p><button class="button" type="submit">Save ${TITLES[section]}</button>${add}</p>
</form>
</section>`;
  }).join("\n");
  return `<h1 class="page-title">Site details</h1>
${bar("details")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<p class="hint">These pages are shown to guests after the passcode. They live only in the site’s database, not in the public code.</p>
<section class="admin-add" aria-labelledby="d-mass">
<h2 id="d-mass">Mass update</h2>
<p class="hint">Change many things at once with an AI assistant: <a href="/api/admin/details/prompt">get a ready-made prompt</a> with today’s details inside, tell your assistant what to change, then paste its reply here. You see what will change before anything is saved. Lists left out of the reply stay as they are.</p>
<form method="post" action="/api/admin/details/import/preview" class="admin-form">
<p><label for="import-text">Reply from your assistant (JSON)</label><br><textarea id="import-text" name="json" rows="8" maxlength="100000" required>${esc(importText)}</textarea></p>
<p><button class="button" type="submit">Preview changes</button></p>
</form>
</section>
<h2>Edit by hand</h2>
${sections}
`;
}


// The page with the prompt to copy into an AI assistant.
export function promptPage({ prompt }) {
  return `<h1 class="page-title">Mass update prompt</h1>
${bar("details")}
<p class="hint">Copy this whole text into your AI assistant, add the changes you want at the end, and paste its reply back on the <a href="/api/admin/details">Site details</a> page. It holds only the details listed there (schedule, addresses, accommodation, wedding party, page text): no guest list, RSVPs, contact lines or passcode. It will be shared with the assistant you paste it into.</p>
<p><button class="button" type="button" data-copy="prompt-text" hidden>Copy the prompt</button></p>
<p><label for="prompt-text" class="sr-only">Prompt</label><textarea id="prompt-text" rows="24" readonly>${esc(prompt)}</textarea></p>
<p><a href="/api/admin/details">Back to Site details</a></p>`;
}

const list = (title, items) => items.length ? `<li>${title}: ${items.map(esc).join("; ")}</li>` : "";
// What a pasted reply would change, with a button to save it. `json` is the checked payload, sent back on confirm.
export function previewPage({ diffs, json, titles }) {
  const blocks = Object.entries(diffs).map(([section, d]) => {
    const none = !d.added.length && !d.removed.length && !d.changed.length && !d.reordered;
    return `<section class="admin-add"><h2>${esc(titles[section])}</h2>
${none ? `<p class="hint">No change (${d.same} row${d.same === 1 ? "" : "s"}).</p>` : `<ul>${list("Added", d.added)}${list("Changed", d.changed)}${list("Removed", d.removed)}${d.reordered ? "<li>The order changes.</li>" : ""}${d.same ? `<li>${d.same} row${d.same === 1 ? "" : "s"} unchanged.</li>` : ""}</ul>`}</section>`;
  }).join("\n");
  const nothing = Object.values(diffs).every(d => !d.added.length && !d.removed.length && !d.changed.length && !d.reordered);
  return `<h1 class="page-title">Check the changes</h1>
${bar("details")}
<p class="hint">Nothing is saved yet. Lists not mentioned in the reply stay as they are.</p>
${blocks}
${nothing ? `<p class="notice">The reply changes nothing.</p>` : `<form method="post" action="/api/admin/details/import" class="admin-form">
<input type="hidden" name="json" value="${esc(json)}">
<p><button class="button" type="submit">Save these changes</button> <a href="/api/admin/details">Cancel</a></p>
</form>`}`;
}
