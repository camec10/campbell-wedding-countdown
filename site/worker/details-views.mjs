// The admin "Site details" screen (WS-AD-7): one form per section, each row a small group of boxes. Every value goes through esc() (WS-SC-3).
import { esc } from "./layout.mjs";
import { FIELDS, LIMITS, canAdd, ID_FROM, SECTIONS } from "./details.mjs";
import { bar } from "./admin-views.mjs";

const TITLES = { events: "Schedule", accommodation: "Guest Accommodation", party: "Wedding Party", story: "Home: Love Story", faqs: "FAQs", attire: "Wedding Attire", things: "Things To Do" };
const ORDER = ["story", "events", "accommodation", "party", "attire", "things", "faqs"];
const HINTS = {
  events: "One event per row. Days and the “Add to calendar” files are made from the date and time (Italy time). Tick Remove to delete an event; press Add row for another one (an added row left empty is skipped when you save).",
  accommodation: "Each row is one block on the Guest Accommodation page.",
  party: "Shown in the order of the Order boxes (1 first). The couple first, then parents, then the rest.",
  story: "The text under “Love Story” on the Home page. Leave it empty to hide the section.",
  faqs: "One row per question, in the order shown on the FAQs page. Add a row to add a question.",
  attire: "One row per event on the Wedding Attire page, in the order shown. Fill Ladies and Gentlemen, or just the single line.",
  things: "A ranked list: the first row is number 1 on the Things To Do page.",
};

function row(section, n, r, hidden) {
  const boxes = FIELDS[section].map(([key, label, max, kind]) => {
    const id = `${section}-${n}-${key}`, v = r[key] ?? "";
    const input = kind === "long" ? `<textarea id="${id}" name="${n}_${key}" rows="${max > 1000 ? 8 : 2}" maxlength="${max}">${esc(v)}</textarea>` : `<input id="${id}" name="${n}_${key}" type="text" maxlength="${max}" value="${esc(v)}">`;
    return `<p><label for="${id}">${esc(label)}</label><br>${input}</p>`;
  }).join("\n");
  const order = section === "party" ? `<p><label for="party-${n}-order">Order</label><br><input id="party-${n}-order" name="${n}_order" type="text" inputmode="numeric" maxlength="3" size="3" value="${hidden ? "" : n + 1}"></p>` : "";
  const idField = ID_FROM[section] && r.id ? `<input type="hidden" name="${n}_id" value="${esc(r.id)}">` : "";
  const remove = hidden ? "" : `<p><label><input type="checkbox" name="${n}_remove" value="1"> Remove this row</label></p>`;
  return `<li class="admin-party"><fieldset><legend>${hidden ? "New" : `Row ${n + 1}`}</legend>\n${idField}${order}${boxes}\n${remove}</fieldset></li>`;
}

// `lists` are the saved rows; `typed` (section, rows, extra) replaces one section's rows after a refused save or an "Add row", and `extra` is how many blank rows to show.
export function detailsPage({ lists, notice = "", error = "", typed = null, importText = "", sections: shownSections = SECTIONS }) {
  const sections = ORDER.filter(s => shownSections.includes(s)).map(section => {
    const rows = typed?.section === section ? typed.rows : lists[section];
    const shown = rows.map((r, n) => row(section, n, r, false));
    const extra = typed?.section === section ? Math.min(typed.extra ?? 0, LIMITS[section] - rows.length) : 0;
    for (let i = 0; i < extra; i++) shown.push(row(section, rows.length + i, {}, true));
    const add = canAdd(section, rows.length + extra) ? ` <button class="button small" type="submit" name="add" value="1" formnovalidate>Add row</button>` : "";
    return `<section class="admin-add" aria-labelledby="d-${section}">
<h2 id="d-${section}">${TITLES[section]}</h2>
<p class="hint">${HINTS[section]}</p>
<form method="post" action="/api/admin/details/${section}#d-${section}" class="admin-form">
<input type="hidden" name="extra" value="${extra}">
<ul class="admin-parties">\n${shown.join("\n") || '<li class="hint">Nothing here yet.</li>'}\n</ul>
<p><button class="button" type="submit">Save ${TITLES[section]}</button>${add}</p>
</form>
</section>`;
  }).join("\n");
  return `<h1 class="page-title">Site details</h1>
${bar("details")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<p class="hint">These pages are shown to guests after the passcode. They live only in the site’s database, not in the public code.</p>
${sections}
<section class="admin-add" aria-labelledby="d-import">
<h2 id="d-import">Paste all details at once</h2>
<p class="hint">For the first load: paste the JSON text you were given (events and accommodation${shownSections.includes("party") ? " and party" : ""}). It replaces every section it contains; nothing changes if any part is wrong.</p>
<form method="post" action="/api/admin/details/import" class="admin-form">
<p><label for="import-text">JSON</label><br><textarea id="import-text" name="json" rows="8" maxlength="100000" required>${esc(importText)}</textarea></p>
<p><button class="button" type="submit">Import</button></p>
</form>
</section>`;
}
