// The admin Style screen (WS-AD-11): one row per kind of text, with its example, three lists, a sample in the chosen look and a button
// back to the standard look. Every value goes through esc() (WS-SC-3).
import { esc } from "./layout.mjs";
import { bar } from "./admin-views.mjs";
import { KINDS, FONTS, COLORS, hasColor, changed, warnings } from "./style.mjs";

// The options of one list, the standard one marked.
const options = (items, current, standard) => Object.entries(items).map(([k, v]) =>
  `<option value="${esc(k)}"${k === current ? " selected" : ""}>${esc(v.label ?? v)}${k === standard ? " (standard)" : ""}</option>`).join("");

// One row of the screen.
function row(kind, c, warn) {
  const k = kind.key;
  return `<fieldset class="style-row">
<legend>${esc(kind.label)} <span class="hint">(${esc(kind.example)})</span></legend>
<p class="style-controls">
<label>Font <select name="f_${k}">${options(FONTS, c.f, kind.def.f)}</select></label>
<label>Weight <select name="b_${k}">${options({ 0: "Regular", 1: "Bold" }, String(c.b), String(kind.def.b))}</select></label>
${hasColor(kind) ? `<label>Color <select name="c_${k}">${options(COLORS, c.c, kind.def.c)}</select></label>` : ""}
</p>
${warn ? `<p class="style-warning" role="note">${esc(warn.text)}</p>` : ""}
<div class="style-preview" aria-label="Sample">${kind.sample}</div>
<p><button class="link-button" type="submit" name="do" value="reset-${k}"${changed(kind, c) ? "" : " disabled"}>Back to standard</button></p>
</fieldset>`;
}

// The Style screen. `choices` are what the boxes show (saved, or typed and not yet saved when `unsaved`); `previewHref` loads the sample look.
export function stylePage({ choices, previewHref, unsaved = false, notice = "", error = "" }) {
  const warns = Object.fromEntries(warnings(choices).map(w => [w.key, w]));
  return `<h1 class="page-title">Style</h1>
${bar("style")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}${unsaved ? `<p class="notice" role="status">This is a preview. Nothing is saved until you tap Save.</p>` : ""}
<p class="hint">Choose how each kind of text looks on the guest pages. Tap Show preview to see your choices in the samples below, then Save. The standard look is the one the site has today.</p>
<form method="post" action="/api/admin/style" class="admin-form style-form">
${KINDS.map(kind => row(kind, choices[kind.key], warns[kind.key])).join("\n")}
<p><button class="button" type="submit" name="do" value="preview">Show preview</button> <button class="button" type="submit" name="do" value="save">Save</button></p>
</form>
<form method="post" action="/api/admin/style/reset" class="admin-form">
<p><button class="link-button danger" type="submit" data-confirm="Put every kind of text back to the standard look?">Back to standard for everything</button></p>
</form>
<link rel="stylesheet" href="${esc(previewHref)}">`;
}
