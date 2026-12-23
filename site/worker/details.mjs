// Site details the couple edit in the admin page (WS-AD-7, WS-AD-8): the schedule, the accommodation blocks, the wedding party and the page text
// (Love Story, FAQs, Wedding Attire, Things To Do). They live in the D1 `settings` table (keys details_* and text_*), never in Git (WS-INV-3).
// Pure helpers plus small D1 reads/writes; `db` is a D1 binding.
import { layout } from "./layout.mjs";
import { HOME } from "../content/site.mjs";
import * as view from "../render.mjs";
import { ICONS } from "../icons.mjs";
import { SECURITY_HEADERS } from "./security.mjs";
import { SHOW_WEDDING_PARTY } from "../pages.mjs";

export const KEYS = { events: "details_events", accommodation: "details_accommodation", party: "details_party",
  vendors: "details_vendors", story: "text_story", faqs: "text_faqs", attire: "text_attire", things: "text_things" };
export const LIMITS = { events: 60, accommodation: 10, party: 40, vendors: 30, story: 1, faqs: 30, attire: 15, things: 20 };
// The vendor types offered first on the Vendors form (WS-PG-15); the admin may type any other.
export const VENDOR_TYPES = ["Accommodation Villa", "Wedding Villa", "Wedding Planner", "Photographer", "Hair and Makeup", "Florist", "Catering"];
// The sections the admin edits and imports; Wedding Party only while its switch is on (WS-PG-12). Its saved rows are kept either way.
export const sectionsFor = show => Object.keys(KEYS).filter(s => show || s !== "party");
export const SECTIONS = sectionsFor(SHOW_WEDDING_PARTY);
// A section can grow by one blank row per press of "Add row" (the Love Story is one fixed entry), up to its limit.
export const canAdd = (section, rowCount) => section !== "story" && rowCount < LIMITS[section];
// Sections whose rows keep an id (the anchor of a FAQ, the photo slot of a person, a Villa or an attire event) and what the first id is made from.
export const ID_FROM = { accommodation: "name", party: "name", vendors: "name", faqs: "question", attire: "event" };
// The form fields of each section, in order: [name, label, max length, kind]. `kind` is "text", "date", "time", "url" or "long".
export const FIELDS = {
  events: [["name", "Event name", 120, "text"], ["date", "Date (YYYY-MM-DD)", 10, "date"], ["time", "Starts (24-hour, like 17:00)", 5, "time"], ["endTime", "Ends (optional)", 5, "time"],
    ["venue", "Venue (optional)", 120, "text"], ["address", "Address (optional)", 250, "text"],
    ["attire", "Attire note (optional)", 300, "text"], ["notes", "Notes (optional)", 1000, "long"], ["icon", "Icon (optional)", 20, "icon"]],
  accommodation: [["heading", "Heading", 120, "text"], ["name", "Name", 120, "text"], ["address", "Address (optional)", 250, "text"],
    ["text", "Short text (optional)", 600, "long"], ["url", "Website (optional, https://…)", 500, "url"]],
  party: [["name", "Name", 120, "text"], ["role", "Role", 120, "text"]],
  vendors: [["type", "Type (like Photographer)", 80, "text"], ["name", "Name", 120, "text"], ["description", "Description (optional)", 800, "long"], ["instagram", "Instagram (optional, @name or link)", 100, "instagram"]],
  story: [["subtitle", "Subtitle (optional)", 200, "text"], ["story", "Story", 8000, "long"]],
  faqs: [["question", "Question", 200, "text"], ["answer", "Answer", 4000, "long"]],
  attire: [["event", "Event", 120, "text"], ["date", "Date (optional, like July 12)", 40, "text"], ["look", "Look (optional, like Black Tie)", 120, "text"],
    ["ladies", "Ladies (optional)", 300, "text"], ["gentlemen", "Gentlemen (optional)", 300, "text"], ["line", "One line for everyone (optional; used instead of the two above)", 300, "text"]],
  things: [["name", "Place", 120, "text"], ["blurb", "One-line description", 300, "text"], ["attractions", "Main attractions", 400, "text"],
    ["url", "Tourism page (optional, https://…)", 500, "url"]],
};
const REQUIRED = { events: ["name", "date", "time"], accommodation: ["heading", "name"], party: ["name", "role"], vendors: ["type", "name"], story: [], faqs: ["question"], attire: ["event"], things: ["name"] };

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isHttps = s => { try { const u = new URL(s); return u.protocol === "https:" && !!u.hostname; } catch { return false; } };
const isIcon = s => s === "none" || s in ICONS;
// An Instagram name typed as @name, name or an instagram.com link becomes the bare name (letters, digits, dots, underscores; at most 30).
export const instagramHandle = v => {
  const m = /^(?:https?:\/\/(?:www\.)?instagram\.com\/)?@?([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/.exec(v);
  return m && !/^\.|\.$|\.\./.test(m[1]) ? m[1] : "";
};
const CHECKS = { date: isDate, time: isTime, url: isHttps, icon: isIcon, instagram: instagramHandle };
const WHAT = { date: "a date like 2027-07-12", time: "a time like 17:00", url: "a link starting with https://", instagram: "an Instagram name like @ourflorist or a link to the profile", icon: "empty (automatic), none, or one of the icon names" };

// One cleaned row of a section, or { error }. `raw` is what was typed; unknown keys are dropped.
function cleanRow(section, raw, n) {
  const row = {};
  for (const [key, label, max, kind] of FIELDS[section]) {
    const v = typeof raw[key] === "string" ? raw[key].replace(/\r\n?/g, "\n").trim() : "";
    if ([...v].length > max) return { error: `Row ${n}: “${label}” is too long (at most ${max} characters).` };
    if (CONTROL.test(v) || (kind !== "long" && v.includes("\n"))) return { error: `Row ${n}: “${label}” has characters that aren’t allowed.` };
    if (v && CHECKS[kind] && !CHECKS[kind](v)) return { error: `Row ${n}: “${label}” must be ${WHAT[kind]}.` };
    row[key] = kind === "instagram" ? instagramHandle(v) : v;
  }
  for (const key of REQUIRED[section]) if (!row[key]) return { error: `Row ${n}: “${FIELDS[section].find(f => f[0] === key)[1]}” is needed.` };
  if (section === "events" && row.endTime && row.endTime <= row.time) return { error: `Row ${n}: the end time must be after the start time.` };
  return { row };
}

// A short address-safe id from an event's date and name.
const slug = e => `${e.date}-${e.name}`.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const slugName = n => String(n).toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

// Gives every row of an id section the id it has, or a new one made from its name or question (the same short form the photo places used before
// they had ids, so photos uploaded then keep their place); a repeated id gets -2, -3.
export function giveIds(section, list) {
  const used = new Set(list.map(r => r.id).filter(Boolean)), seen = new Set();
  for (const r of list) {
    let id = r.id;
    if (!id || seen.has(id)) { const base = slugName(r[ID_FROM[section]]) || "item"; id = base; for (let n = 2; used.has(id) || seen.has(id); n++) id = `${base}-${n}`; used.add(id); }
    seen.add(id); r.id = id;
  }
  return list;
}

// A row left empty. A vendor row with only a type (the form offers the types ready-filled) counts as empty too.
export const isBlankRow = (section, raw) => FIELDS[section].every(([k]) => !String(raw[k] ?? "").trim() || (section === "vendors" && k === "type"));

// Checks a whole section (a list of typed rows; all-blank rows are ignored). Returns { list } or { error }; nothing is saved here.
export function cleanSection(section, rows) {
  if (!FIELDS[section] || !Array.isArray(rows)) return { error: "That isn’t a list of rows." };
  const list = [];
  for (const [i, raw] of rows.entries()) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: `Row ${i + 1} isn’t a row.` };
    if (isBlankRow(section, raw)) continue;
    const res = cleanRow(section, raw, list.length + 1); // the number the redrawn form shows: empty and removed rows are not shown again
    if (res.error) return res;
    if (ID_FROM[section]) res.row.id = typeof raw.id === "string" && /^[a-z0-9-]{1,40}$/.test(raw.id) ? raw.id : "";
    list.push(res.row);
  }
  if (list.length > LIMITS[section]) return { error: `At most ${LIMITS[section]} rows here.` };
  if (ID_FROM[section]) {
    // A row keeps the id it was saved with (so a person's photo slot, WS-PH-7, and a FAQ's address stay theirs when the text is edited); a new one gets it from the name or question.
    giveIds(section, list);
  }
  if (section === "events") {
    const used = new Set();
    for (const e of list) { let id = slug(e) || "event", n = 2; const base = id; while (used.has(id)) id = `${base}-${n++}`; used.add(id); e.id = id; }
    list.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  }
  return { list };
}

// Reads the rows typed in an admin form: fields named `<n>_<key>` (n from 0) and an optional `<n>_remove` tick.
// Wedding party rows keep the order typed in their `<n>_order` boxes (then their place in the form).
export function rowsFromForm(section, body) {
  const rows = [];
  for (let n = 0; n < 2 * LIMITS[section] + 1; n++) {
    if (body[`${n}_remove`]) continue;
    const o = Number(String(body[`${n}_order`] ?? "").trim());
    rows.push({ n, o: Number.isFinite(o) && o > 0 ? o : 1e6 + n, row: { ...Object.fromEntries(FIELDS[section].map(([k]) => [k, body[`${n}_${k}`] ?? ""])), ...(ID_FROM[section] ? { id: String(body[`${n}_id`] ?? "") } : {}) } });
  }
  if (section === "party" || section === "vendors") rows.sort((a, b) => a.o - b.o || a.n - b.n);
  return rows.map(r => r.row);
}

// Where a row typed in the form (number `n`) ended up in the saved list, or -1: by its id, else by its first two boxes.
export function findRow(section, body, n, list) {
  const val = k => String(body[`${n}_${k}`] ?? "").trim(), id = val("id");
  const at = ID_FROM[section] && id ? list.findIndex(r => r.id === id) : -1;
  if (at >= 0) return at;
  const [a, b] = FIELDS[section];
  return list.findIndex(r => r[a[0]] === val(a[0]) && (!b || r[b[0]] === val(b[0])));
}

// ---- Storage ----
export async function loadDetails(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key IN ('details_events', 'details_accommodation', 'details_party', 'details_vendors', 'text_story', 'text_faqs', 'text_attire', 'text_things')").all();
  const m = new Map(results.map(r => [r.key, r.value]));
  const read = k => { try { const v = JSON.parse(m.get(k) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  return Object.fromEntries(Object.keys(KEYS).map(k => [k, ID_FROM[k] ? giveIds(k, read(KEYS[k])) : read(KEYS[k])]));
}
export async function saveSection(db, section, list) {
  await db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(KEYS[section], JSON.stringify(list)).run();
}

// A pasted row with no id but the name of a saved row keeps that row's id, so a mass update never moves a photo place (WS-PH-7).
// A vendor renamed in the paste also keeps its id when it is the only unclaimed saved vendor of its type (one vendor per type is the usual case).
export function withKnownIds(section, rows, saved = []) {
  if (!ID_FROM[section] || !Array.isArray(rows)) return rows;
  const key = r => String(r?.[ID_FROM[section]] ?? "").trim().toLowerCase(), byName = new Map(saved.map(r => [key(r), r.id]));
  const out = rows.map(r => r && typeof r === "object" && !Array.isArray(r) && !r.id && byName.has(key(r)) ? { ...r, id: byName.get(key(r)) } : r);
  if (section !== "vendors") return out;
  const isRow = r => r && typeof r === "object" && !Array.isArray(r), type = r => String(r?.type ?? "").trim().toLowerCase();
  const claimed = new Set(out.filter(isRow).map(r => r.id).filter(Boolean)), free = saved.filter(v => !claimed.has(v.id));
  return out.map(r => {
    if (!isRow(r) || r.id) return r;
    const same = free.filter(v => type(v) === type(r)), rival = out.filter(o => isRow(o) && !o.id && type(o) === type(r)).length;
    return same.length === 1 && rival === 1 ? { ...r, id: same[0].id } : r;
  });
}

// Saves a pasted payload (see mass-update.mjs). Every section given is checked first; nothing is saved when any is wrong.
export async function importDetails(db, text, sections = SECTIONS) {
  const { parsePayload } = await import("./mass-update.mjs");
  const parsed = parsePayload(text, sections, await loadDetails(db));
  if (parsed.error) return parsed;
  for (const [section, list] of Object.entries(parsed.sections)) await saveSection(db, section, list);
  return { ok: true, sections: Object.keys(parsed.sections) };
}

// ---- Turning saved rows into what the page renderers expect (the same shapes as the sample content) ----
const dayLabel = date => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const timeLabel = t => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };

// Saved events to [{ day, items }] in date and time order.
export function toDays(events) {
  const days = [];
  for (const e of [...events].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))) {
    let d = days.find(x => x.date === e.date);
    if (!d) days.push(d = { date: e.date, day: dayLabel(e.date), items: [] });
    d.items.push({ id: e.id, name: e.name, time: timeLabel(e.time), start: `${e.date}T${e.time}`, ...(e.endTime ? { end: `${e.date}T${e.endTime}` } : {}),
      ...Object.fromEntries(["venue", "address", "attire", "notes", "icon"].filter(k => e[k]).map(k => [k, e[k]])) });
  }
  return days.map(({ date, ...d }) => d);
}

// Paragraphs of a typed text: blank lines separate them.
const paras = t => String(t ?? "").split(/\n{2,}/).map(x => x.trim()).filter(Boolean);
// The Love Story as the Home page expects it.
export const toStory = rows => ({ subtitle: rows[0]?.subtitle ?? "", paragraphs: paras(rows[0]?.story) });
// FAQs: an answer paragraph that is just {{dress}} becomes the dress-code list; an empty answer shows "Answer coming soon".
export const toFaqs = rows => rows.map(r => ({ id: r.id, q: r.question, answer: paras(r.answer).length ? paras(r.answer).map(x => x === "{{dress}}" ? { dress: true } : x) : null }));
export const toAttire = rows => rows.map(({ id, date, event, look, ladies, gentlemen, line }) => ({ id, date, event, look, ladies, gentlemen, line }));
export const toThings = rows => rows.map(r => ({ ...r, url: r.url || null }));

// The pages answered from the saved details: [title, body(details), scripts].
// The Wedding Party page is answered only while its switch is on (WS-PG-12); otherwise its address is not served.
const pagesFor = show => ({
  "/": ["Home", d => view.home({ HOME: { ...HOME, photos: [], loveStory: toStory(d.story) } }), ["/countdown.js", "/carousel.js"]],
  "/schedule": ["Schedule", d => view.schedule({ EVENTS: toDays(d.events) })],
  "/accommodation": ["Guest Accommodation", d => view.accommodation({ ACCOMMODATION: d.accommodation }), ["/gallery.js"]],
  ...(show ? { "/wedding-party": ["Wedding Party", d => view.weddingParty({ WEDDING_PARTY: d.party })] } : {}),
  "/vendors": ["Vendors", d => view.vendors({ VENDORS: d.vendors })],
  "/attire": ["Wedding Attire", d => view.attire({ ATTIRE: toAttire(d.attire) })],
  "/things-to-do": ["Things To Do", d => view.thingsToDo({ THINGS_TO_DO: toThings(d.things) })],
  "/faqs": ["FAQs", d => view.faqs({ FAQS: toFaqs(d.faqs), ATTIRE: toAttire(d.attire) }), ["/faqs.js"]],
});
export const isDetailsPath = (path, show = SHOW_WEDDING_PARTY) => path in pagesFor(show);

export async function detailsResponse(db, path, method, show = SHOW_WEDDING_PARTY) {
  const PAGES = pagesFor(show);
  if (method !== "GET" && method !== "HEAD") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", allow: "GET, HEAD" } });
  const details = await loadDetails(db);
  const headers = { ...SECURITY_HEADERS, "cache-control": "private, no-store" };
  if (path in PAGES) {
    const [title, body, scripts = []] = PAGES[path];
    return new Response(layout({ title, current: path, body: body(details), scripts }), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
}
