// Site details the couple edit in the admin page (WS-AD-7): the schedule, the accommodation blocks and the wedding party.
// They live in the D1 `settings` table (keys details_events, details_accommodation, details_party), never in Git (WS-INV-3).
// Pure helpers plus small D1 reads/writes; `db` is a D1 binding.
import { layout } from "./layout.mjs";
import * as view from "../render.mjs";
import { eventIcs } from "../ics.mjs";
import { SECURITY_HEADERS } from "./security.mjs";
import { SHOW_WEDDING_PARTY } from "../pages.mjs";
import { listSlot } from "./photos.mjs";

export const KEYS = { events: "details_events", accommodation: "details_accommodation", party: "details_party", vendors: "details_vendors" };
export const LIMITS = { events: 60, accommodation: 10, party: 40, vendors: 30 };
// The vendor types offered first on the Vendors form (WS-PG-13); the admin may type any other.
export const VENDOR_TYPES = ["Accommodation Villa", "Wedding Villa", "Wedding Planner", "Photographer", "Hair and Makeup", "Florist", "Catering"];
// Sections whose rows keep the order typed in their Order boxes and each keep a stable id (their photo slot hangs on it).
const ORDERED = ["party", "vendors"];
export const BLANK_ROWS = 3;
// The sections the admin edits and imports; Wedding Party only while its switch is on (WS-PG-12). Its saved rows are kept either way.
export const sectionsFor = show => Object.keys(KEYS).filter(s => show || s !== "party");
export const SECTIONS = sectionsFor(SHOW_WEDDING_PARTY);
// The form fields of each section, in order: [name, label, max length, kind]. `kind` is "text", "date", "time", "url" or "long".
export const FIELDS = {
  events: [["name", "Event name", 120, "text"], ["date", "Date (YYYY-MM-DD)", 10, "date"], ["time", "Starts (24-hour, like 17:00)", 5, "time"], ["endTime", "Ends (optional)", 5, "time"],
    ["venue", "Venue (optional)", 120, "text"], ["address", "Address (optional)", 250, "text"], ["mapUrl", "Map link (optional, https://…)", 500, "url"],
    ["attire", "Attire note (optional)", 300, "text"], ["notes", "Notes (optional)", 1000, "long"]],
  accommodation: [["heading", "Heading", 120, "text"], ["name", "Name", 120, "text"], ["address", "Address (optional)", 250, "text"],
    ["text", "Short text (optional)", 600, "long"], ["url", "Website (optional, https://…)", 500, "url"]],
  party: [["name", "Name", 120, "text"], ["role", "Role", 120, "text"]],
  vendors: [["type", "Type (like Photographer)", 80, "text"], ["name", "Name", 120, "text"], ["description", "Description (optional)", 800, "long"], ["instagram", "Instagram (optional, @name or link)", 100, "instagram"]],
};
const REQUIRED = { events: ["name", "date", "time"], accommodation: ["heading", "name"], party: ["name", "role"], vendors: ["type", "name"] };

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isHttps = s => { try { const u = new URL(s); return u.protocol === "https:" && !!u.hostname; } catch { return false; } };
// An Instagram name typed as @name, name or an instagram.com link becomes the bare name (letters, digits, dots, underscores; at most 30).
export const instagramHandle = v => {
  const m = /^(?:https?:\/\/(?:www\.)?instagram\.com\/)?@?([A-Za-z0-9._]{1,30})\/?(?:\?.*)?$/.exec(v);
  return m && !/^\.|\.$|\.\./.test(m[1]) ? m[1] : "";
};
const CHECKS = { date: isDate, time: isTime, url: isHttps, instagram: instagramHandle };
const WHAT = { date: "a date like 2027-07-12", time: "a time like 17:00", url: "a link starting with https://", instagram: "an Instagram name like @ourflorist or a link to the profile" };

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

// A row left empty. A vendor row with only a type (the form offers the types ready-filled) counts as empty too.
const isBlankRow = (section, raw) => FIELDS[section].every(([k]) => !String(raw[k] ?? "").trim() || (section === "vendors" && k === "type"));

// Checks a whole section (a list of typed rows; all-blank rows are ignored). Returns { list } or { error }; nothing is saved here.
export function cleanSection(section, rows) {
  if (!FIELDS[section] || !Array.isArray(rows)) return { error: "That isn’t a list of rows." };
  const list = [];
  for (const [i, raw] of rows.entries()) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: `Row ${i + 1} isn’t a row.` };
    if (isBlankRow(section, raw)) continue;
    const res = cleanRow(section, raw, list.length + 1); // the number the redrawn form shows: empty and removed rows are not shown again
    if (res.error) return res;
    if (ORDERED.includes(section)) res.row.id = typeof raw.id === "string" && /^[a-z0-9-]{1,40}$/.test(raw.id) ? raw.id : "";
    list.push(res.row);
  }
  if (list.length > LIMITS[section]) return { error: `At most ${LIMITS[section]} rows here.` };
  if (ORDERED.includes(section)) {
    // A person keeps the id they were saved with (so their photo slot, WS-PH-7, stays theirs when the name is edited); a new one gets it from the name.
    const used = new Set();
    for (const p of list) { let id = p.id || slugName(p.name) || (section === "vendors" ? "vendor" : "person"), n = 2; const base = id; while (used.has(id)) id = `${base}-${n++}`; used.add(id); p.id = id; }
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
  for (let n = 0; n < LIMITS[section] + BLANK_ROWS + 1; n++) {
    if (body[`${n}_remove`]) continue;
    const o = Number(String(body[`${n}_order`] ?? "").trim());
    rows.push({ n, o: Number.isFinite(o) && o > 0 ? o : 1e6 + n, row: { ...Object.fromEntries(FIELDS[section].map(([k]) => [k, body[`${n}_${k}`] ?? ""])), ...(ORDERED.includes(section) ? { id: String(body[`${n}_id`] ?? "") } : {}) } });
  }
  if (ORDERED.includes(section)) rows.sort((a, b) => a.o - b.o || a.n - b.n);
  return rows.map(r => r.row);
}

// ---- Storage ----
export async function loadDetails(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key IN ('details_events', 'details_accommodation', 'details_party', 'details_vendors')").all();
  const m = new Map(results.map(r => [r.key, r.value]));
  const read = k => { try { const v = JSON.parse(m.get(k) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  return { events: read(KEYS.events), accommodation: read(KEYS.accommodation), party: read(KEYS.party), vendors: read(KEYS.vendors) };
}
export async function saveSection(db, section, list) {
  await db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(KEYS[section], JSON.stringify(list)).run();
}

// An imported vendor row with no id of its own takes the id of the saved vendor with the same name, or else the only unclaimed saved vendor of
// the same type, so editing a name and importing again keeps the vendor's photo place (`vendor:<id>`, WS-PH-7).
export function keepVendorIds(rows, saved) {
  if (!Array.isArray(rows)) return rows;
  const taken = new Set(rows.map(r => r?.id).filter(Boolean)), norm = x => String(x ?? "").trim().toLowerCase();
  const free = saved.filter(v => !taken.has(v.id)), out = rows.map(r => ({ ...r }));
  const claim = (row, v) => { row.id = v.id; free.splice(free.indexOf(v), 1); };
  for (const r of out) if (r && typeof r === "object" && !r.id) { const v = free.find(v => norm(v.name) === norm(r.name)); if (v) claim(r, v); }
  for (const r of out) if (r && typeof r === "object" && !r.id) {
    const same = free.filter(v => norm(v.type) === norm(r.type));
    if (same.length === 1 && out.filter(o => o && !o.id && norm(o.type) === norm(r.type)).length === 1) claim(r, same[0]);
  }
  return out;
}

// Imports a pasted JSON text { events?, accommodation?, party?, vendors? }. Every section given is checked first; nothing is saved when any is wrong.
export async function importDetails(db, text, sections = SECTIONS) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: "That isn’t valid JSON. Paste the whole text you were given." }; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "Expected an object with events, accommodation and party lists." };
  const clean = {};
  for (const section of sections) {
    if (!(section in data)) continue;
    const res = cleanSection(section, section === "vendors" ? keepVendorIds(data[section], (await loadDetails(db)).vendors) : data[section]);
    if (res.error) return { error: `${section}: ${res.error}` };
    clean[section] = res.list;
  }
  if (!Object.keys(clean).length) return { error: "Nothing to import: expected events, accommodation or party." };
  for (const [section, list] of Object.entries(clean)) await saveSection(db, section, list);
  return { ok: true, sections: Object.keys(clean) };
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
      ...Object.fromEntries(["venue", "address", "mapUrl", "attire", "notes"].filter(k => e[k]).map(k => [k, e[k]])) });
  }
  return days.map(({ date, ...d }) => d);
}

// The pages and the calendar files (WS-PG-3 to WS-PG-5) answered from the saved details. null when the path is not one of them.
// The Wedding Party page is answered only while its switch is on (WS-PG-12); otherwise its address is not served.
const pagesFor = show => ({ "/schedule": ["Schedule", d => view.schedule({ EVENTS: toDays(d.events) })],
  "/accommodation": ["Guest Accommodation", d => view.accommodation({ ACCOMMODATION: d.accommodation })],
  "/vendors": ["Vendors", d => view.vendors({ VENDORS: d.vendors })],
  ...(show ? { "/wedding-party": ["Wedding Party", d => view.weddingParty({ WEDDING_PARTY: d.party })] } : {}) });
export const isDetailsPath = (path, show = SHOW_WEDDING_PARTY) => path in pagesFor(show) || /^\/calendar\/[a-z0-9-]+\.ics$/.test(path);

export async function detailsResponse(db, path, method, show = SHOW_WEDDING_PARTY) {
  const PAGES = pagesFor(show);
  if (method !== "GET" && method !== "HEAD") return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", allow: "GET, HEAD" } });
  const details = await loadDetails(db);
  // Each vendor's one photo (the `vendor:<id>` slot, WS-PH-7), when there is one.
  if (path === "/vendors") details.vendors = await Promise.all(details.vendors.map(async v => ({ ...v, photo: (await listSlot(db, `vendor:${v.id}`))[0] })));
  const headers = { ...SECURITY_HEADERS, "cache-control": "private, no-store" };
  if (path in PAGES) {
    const [title, body] = PAGES[path];
    return new Response(layout({ title, current: path, body: body(details) }), { status: 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
  const id = path.slice("/calendar/".length, -".ics".length);
  const event = toDays(details.events).flatMap(d => d.items).find(e => e.id === id);
  if (!event) return new Response(layout({ title: "Page not found", body: `<h1 class="page-title">Page not found</h1>\n<p class="coming">We couldn’t find that page.</p>\n<p class="coming"><a class="button" href="/">Back to Home</a></p>` }),
    { status: 404, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  return new Response(eventIcs(event), { status: 200, headers: { ...headers, "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${id}.ics"` } });
}
