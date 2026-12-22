// The admin Style screen (WS-AD-11, WS-LK-8): which font, weight and color each kind of text uses, chosen from fixed lists.
// Only keys from the lists below are ever saved or turned into CSS, never free text, so nothing a person types can reach a stylesheet.
// With nothing saved the generated stylesheet is empty and the site looks exactly as site/src/style.css draws it. Pure except loadStyle/saveStyle/clearStyle (D1).

// The three fonts already on the site (WS-LK-2). `normal` is the weight used when Bold is off; Pinyon Script has only one weight, so
// Bold there is the browser's slightly thickened version (as on the Schedule dates today).
export const FONTS = {
  pinyon: { label: "Pinyon Script (cursive)", stack: '"Pinyon Script", "Snell Roundhand", "Apple Chancery", cursive', normal: 400, script: true },
  cinzel: { label: "Cinzel (capitals)", stack: '"Cinzel", Georgia, "Times New Roman", serif', normal: 400 },
  cormorant: { label: "Cormorant Garamond (book text)", stack: '"Cormorant Garamond", Garamond, Georgia, "Times New Roman", serif', normal: 500 },
};
// Black is the site's text color (#3E3E3E, WS-LK-1); gold is the deep gold that reads on white (4.7:1, WS-LK-5).
export const COLORS = { black: { label: "Black", value: "#3E3E3E" }, gold: { label: "Gold", value: "#946D14" } };

// How much bigger or smaller a size is when a kind moves from one font to another, since the fonts differ in how large they look.
const RATIO = { pinyon: { cinzel: 0.65, cormorant: 0.8 }, cinzel: { pinyon: 1.55, cormorant: 1.1 }, cormorant: { pinyon: 1.4, cinzel: 0.9 } };

// Pages where the admin keeps its own plain font (WS-LK-2): none of the chosen styles apply there.
const ADMIN = ".admin-bar, .admin-form, .photo-slot-admin";

// The kinds of text, in the order they show on the screen. `def` is today's look (from site/src/style.css, kept honest by a test).
// A part is the CSS it changes: `sel` on the real pages, `pv` in the preview, `size` (and `narrow` below 900px) so a change of font can resize it,
// `weight: false` / `color: false` where Bold or Color does not apply, `soft` for the paragraph rule that real classes must still beat.
export const KINDS = [
  { key: "page", label: "Page titles", example: "like Schedule or Guest Accommodation", def: { f: "pinyon", b: 0, c: "black" },
    parts: [{ sel: [".page-title"], size: "clamp(2.4rem, 8vw, 3.6rem)" }],
    sample: '<h1 class="page-title">Schedule</h1>' },
  { key: "section", label: "Section titles", example: "like Love Story or Villa Rental", def: { f: "pinyon", b: 0, c: "black" },
    parts: [{ sel: [".section-title:not(.attire-title)"], size: "clamp(2rem, 6vw, 2.8rem)" }, { sel: [".places h2"], size: "clamp(1.8rem, 5vw, 2.4rem)" }],
    sample: '<h2 class="section-title">Love Story</h2>' },
  { key: "dates", label: "Schedule dates", example: "like Saturday, July 12", def: { f: "pinyon", b: 1, c: "gold" },
    parts: [{ sel: [".day-title"], size: "clamp(2rem, 6vw, 2.8rem)" }],
    sample: '<h2 class="day-title">Saturday, July 12</h2>' },
  { key: "events", label: "Event names and small headings", example: "like Welcome Party or New here?", def: { f: "cinzel", b: 1, c: "black" },
    parts: [{ sel: [".event h3"], size: "1.05rem" }, { sel: [".attire-title"], size: "clamp(1.25rem, 5.4vw, 1.9rem)" },
      { sel: [".step-title"], size: "1.4rem" }, { sel: [".vendor-name"], size: "1.25rem" }],
    sample: '<div class="event"><h3>Welcome Party &amp; Al Fresco Dinner</h3></div>' },
  { key: "addresses", label: "Names and addresses", example: "like the Villa name and its address", def: { f: "cinzel", b: 0, c: "black" },
    parts: [{ sel: [".cinzel-line"], size: "1rem" }],
    sample: '<p class="strong cinzel-line">Villa Example</p><p class="cinzel-line">Via di Prova 1, Lucca</p>' },
  { key: "homedates", label: "Home dates and place", example: "like July 12 – 15, 2027 on the Home page", def: { f: "cinzel", b: 0, c: "black" },
    parts: [{ sel: [".when", ".where"], size: "clamp(.85rem, 4.6vw, 1.5rem)" }],
    sample: '<p class="when">July 12 – 15, 2027</p><p class="where">Lucca, Tuscany</p>' },
  { key: "countdown", label: "Countdown", example: "like the days, hours and minutes on Home", def: { f: "cinzel", b: 1, c: "black" },
    parts: [{ sel: [".countdown .cd-n"], size: "clamp(1.5rem, 8vw, 2.4rem)" }, { sel: [".countdown .cd-l"], size: "clamp(.55rem, 2.6vw, .9rem)", weight: false }],
    sample: '<div class="countdown"><p class="cd-col"><span class="cd-n">204</span><span class="cd-l">Days</span></p><p class="cd-col"><span class="cd-n">11</span><span class="cd-l">Hours</span></p><p class="cd-col"><span class="cd-n">36</span><span class="cd-l">Minutes</span></p><p class="cd-col"><span class="cd-n">09</span><span class="cd-l">Seconds</span></p></div>' },
  { key: "paragraphs", label: "Paragraphs", example: "like the Love Story, FAQ answers and event details", def: { f: "cormorant", b: 0, c: "black" },
    parts: [{ sel: [":where(main) :where(p:not(.when, .where, .cd-col, .vendor-type, .role, .hint, .counter, .menu-name, .cinzel-line, .time), li, dd, .answer)"],
      pv: [".pv-paragraph"], size: "1.25rem", soft: true }],
    sample: '<p class="pv-paragraph">We can’t wait to celebrate with you in Tuscany. Please come hungry and ready to dance.</p>' },
  { key: "menu", label: "Menu links", example: "like Schedule and Things To Do in the menu", def: { f: "cinzel", b: 0, c: "black" },
    parts: [{ sel: ["#site-nav a"], pv: [".nav-sample a"], size: ".78rem", narrow: "1.7rem" }],
    sample: '<p class="nav-sample"><a href="#" tabindex="-1">Schedule</a></p>' },
  { key: "buttons", label: "Buttons", example: "like RSVP", def: { f: "cinzel", b: 0, c: "black" }, color: false,
    parts: [{ sel: [".button:not(.small)"], pv: [".button"], size: ".85rem" }, { sel: [".button.small"], size: ".75rem" }],
    sample: '<p><span class="button">RSVP</span></p>' },
];
export const KIND_KEYS = KINDS.map(k => k.key);

// The standard look: every kind at its default.
export const standard = () => Object.fromEntries(KINDS.map(k => [k.key, { ...k.def }]));

// True when a kind lets the person pick a color (the buttons keep white text on their dark fill).
export const hasColor = kind => kind.color !== false;

// The choices for every kind (defaults filled in) from what was saved. Anything unknown or malformed is ignored, so a bad
// setting falls back to the standard look and never breaks a page.
export function resolve(saved) {
  const out = standard();
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return out;
  for (const k of KINDS) {
    const row = saved[k.key];
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    if (typeof row.f === "string" && Object.hasOwn(FONTS, row.f)) out[k.key].f = row.f;
    if (row.b === 0 || row.b === 1) out[k.key].b = row.b;
    if (hasColor(k) && typeof row.c === "string" && Object.hasOwn(COLORS, row.c)) out[k.key].c = row.c;
  }
  return out;
}

// What to save: only the fields that differ from the standard look (so a later change to the standard still reaches the rest).
export function toSaved(choices) {
  const out = {};
  for (const k of KINDS) {
    const c = choices[k.key], row = {};
    if (c.f !== k.def.f) row.f = c.f;
    if (c.b !== k.def.b) row.b = c.b;
    if (hasColor(k) && c.c !== k.def.c) row.c = c.c;
    if (Object.keys(row).length) out[k.key] = row;
  }
  return out;
}

// True when a kind differs from the standard in any way.
export const changed = (kind, c) => c.f !== kind.def.f || c.b !== kind.def.b || (hasColor(kind) && c.c !== kind.def.c);

// Reads the screen's form (fields f_<kind>, b_<kind>, c_<kind>). Returns { choices } or { error } when a value is not in the lists.
export function choicesFromForm(body) {
  const choices = standard();
  for (const k of KINDS) {
    const f = body[`f_${k.key}`], b = body[`b_${k.key}`], c = body[`c_${k.key}`];
    if (f !== undefined) { if (typeof f !== "string" || !Object.hasOwn(FONTS, f)) return { error: "Please pick a font from the list." }; choices[k.key].f = f; }
    if (b !== undefined) { if (b !== "0" && b !== "1") return { error: "Please pick Regular or Bold." }; choices[k.key].b = Number(b); }
    if (c !== undefined && hasColor(k)) { if (typeof c !== "string" || !Object.hasOwn(COLORS, c)) return { error: "Please pick a color from the list." }; choices[k.key].c = c; }
  }
  return { choices };
}

// The CSS for one part of one kind, or "" when nothing about it changed. `preview` aims it at the sample boxes on the Style screen instead of the real pages.
function partCss(kind, part, c, preview) {
  const d = kind.def;
  const decl = [];
  const font = c.f !== d.f, bold = c.b !== d.b, color = hasColor(kind) && part.color !== false && c.c !== d.c;
  const narrow = [];
  if (font) {
    decl.push(`font-family: ${FONTS[c.f].stack}`);
    if (part.size) decl.push(`font-size: calc(${part.size} * ${RATIO[d.f][c.f] ?? 1})`);
    if (part.narrow) narrow.push(`font-size: calc(${part.narrow} * ${RATIO[d.f][c.f] ?? 1})`);
    // Script is never capitals or spaced out.
    if (FONTS[c.f].script) decl.push("text-transform: none", "letter-spacing: normal");
  }
  if ((font || bold) && part.weight !== false) decl.push(`font-weight: ${c.b ? 700 : FONTS[c.f].normal}`);
  if (color) decl.push(`color: ${COLORS[c.c].value}`);
  if (!decl.length) return "";
  const bang = part.soft && !preview ? "" : " !important";
  const body = list => list.map(x => `${x}${bang}`).join("; ");
  const scope = part.soft ? `:where(body:not(:has(${ADMIN}))) ` : `body:not(:has(${ADMIN})) `;
  const sels = (preview ? (part.pv ?? part.sel).map(s => `.style-preview ${s}`) : part.sel.map(s => scope + s)).join(", ");
  let css = `${sels} { ${body(decl)}; }\n`;
  if (narrow.length && !preview) css += `@media (max-width: 899px) { ${part.sel.map(s => `html.js ${scope}${s}`).join(", ")} { ${body(narrow)}; } }\n`;
  return css;
}

// The whole stylesheet for some choices (empty for the standard look). `preview` aims it at the Style screen's sample boxes.
export function styleCss(choices, { preview = false } = {}) {
  let css = "";
  for (const k of KINDS) if (changed(k, choices[k.key])) for (const p of k.parts) css += partCss(k, p, choices[k.key], preview);
  return css ? `/* Chosen in the admin Style screen (WS-AD-11). */\n${css}` : "";
}

// A gentle warning for a choice that is hard to read as running text (script or all-capital Cinzel for paragraphs).
export function warnings(choices) {
  const p = choices.paragraphs;
  if (p.f === "pinyon") return [{ key: "paragraphs", text: "Cursive is hard to read in long paragraphs. It looks lovely in a few words but tiring in a whole paragraph." }];
  if (p.f === "cinzel") return [{ key: "paragraphs", text: "Cinzel draws every letter as a capital, which is tiring to read in long paragraphs. Cormorant Garamond is easier." }];
  return [];
}

// ---- The settings table (one row, key `style`, holding the JSON of the changed fields) ----
export const SETTING = "style";

// The saved choices for every kind. A missing, unreadable or odd value gives the standard look.
export async function loadStyle(db) {
  try {
    const { results } = await db.prepare("SELECT value FROM settings WHERE key = ?1").bind(SETTING).all();
    return resolve(results[0] ? JSON.parse(results[0].value) : null);
  } catch { return standard(); }
}

// Saves the choices (only what differs from the standard); the standard look removes the setting.
export async function saveStyle(db, choices) {
  const saved = toSaved(choices);
  if (!Object.keys(saved).length) return clearStyle(db);
  await db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(SETTING, JSON.stringify(saved)).run();
}

// Back to the standard look for everything.
export async function clearStyle(db) {
  await db.prepare("DELETE FROM settings WHERE key = ?1").bind(SETTING).run();
}

// The choices written into a query string for the preview stylesheet (a short code per kind, never CSS).
export function previewQuery(choices) {
  return new URLSearchParams(KINDS.map(k => [k.key, `${choices[k.key].f}.${choices[k.key].b}.${choices[k.key].c}`])).toString();
}
// The choices back from that query string, ignoring anything not in the lists.
export function choicesFromQuery(params) {
  const saved = {};
  for (const k of KINDS) {
    const [f, b, c] = String(params.get(k.key) ?? "").split(".");
    saved[k.key] = { f, b: b === "1" ? 1 : b === "0" ? 0 : undefined, c };
  }
  return resolve(saved);
}
