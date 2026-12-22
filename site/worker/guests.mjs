// Guest list data and parsing for the admin Guests screen (WS-AD-2). `db` is a D1 binding. Every statement is bound
// (?1, ?2 …), never built from input. Names live only in D1 (WS-INV-3).
import { normalizeName, MAX_NAME_LENGTH } from "./names.mjs";

export const MAX_GUESTS_PER_PARTY = 20;
export const MAX_SPELLINGS = 5;
export const MAX_NOTE = 500;
export const MAX_IMPORT_ROWS = 500;

// A fresh opaque party id (32 hex characters).
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
// Removes control characters and squeezes spaces, so a name is one clean line.
const oneLine = s => String(s).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/gu, " ").trim();

// Parses one line "Name | alternate spelling | another" into { name, spellings } or { error }.
export function parseGuestLine(line) {
  const [first, ...rest] = String(line).split("|").map(oneLine);
  if (!first) return { error: "a name is empty" };
  if ([...first].length > MAX_NAME_LENGTH) return { error: `“${first.slice(0, 20)}…” is longer than ${MAX_NAME_LENGTH} characters` };
  const spellings = [];
  for (const s of rest.filter(Boolean)) {
    if ([...s].length > MAX_NAME_LENGTH) return { error: `an alternate spelling of “${first}” is longer than ${MAX_NAME_LENGTH} characters` };
    if (normalizeName(s) !== normalizeName(first) && !spellings.some(t => normalizeName(t) === normalizeName(s))) spellings.push(s);
  }
  if (spellings.length > MAX_SPELLINGS) return { error: `“${first}” has more than ${MAX_SPELLINGS} alternate spellings` };
  return { name: first, spellings };
}

// Parses a party from a text box: one guest per line, alternate spellings after "|". Returns { guests } or { error }.
export function parseParty(text, note = "") {
  const guests = [];
  for (const raw of String(text ?? "").split(/\r\n|\r|\n/)) {
    if (!raw.trim()) continue;
    const g = parseGuestLine(raw);
    if (g.error) return { error: g.error };
    guests.push(g);
  }
  if (!guests.length) return { error: "Please enter at least one name." };
  if (guests.length > MAX_GUESTS_PER_PARTY) return { error: `A party can have at most ${MAX_GUESTS_PER_PARTY} people.` };
  const seen = new Set();
  for (const g of guests) {
    const k = normalizeName(g.name);
    if (seen.has(k)) return { error: `“${g.name}” is listed twice in this party.` };
    seen.add(k);
  }
  const cleanNote = oneLine(note);
  if ([...cleanNote].length > MAX_NOTE) return { error: `The note is longer than ${MAX_NOTE} characters.` };
  return { guests, note: cleanNote };
}

// Splits CSV or spreadsheet-pasted text into rows of cells. Handles "quoted, cells", doubled quotes, tabs and any line ending.
export function parseTable(text) {
  const rows = [];
  let row = [], cell = "", quoted = false, i = 0;
  const s = String(text ?? "");
  let sep = ",";
  // Each row uses tabs between cells when it has any tab (pasted from a spreadsheet), otherwise commas.
  const pickSep = at => { const end = s.slice(at).search(/[\r\n]/); const line = end < 0 ? s.slice(at) : s.slice(at, at + end); sep = line.includes("\t") ? "\t" : ","; };
  pickSep(0);
  const endCell = () => { row.push(cell); cell = ""; };
  const endRow = () => { endCell(); if (row.some(c => c.trim())) rows.push(row); row = []; };
  for (; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) endCell();
    else if (c === "\r" || c === "\n") { if (c === "\r" && s[i + 1] === "\n") i++; endRow(); pickSep(i + 1); }
    else cell += c;
  }
  if (quoted) throw new Error("A quoted cell is not closed.");
  if (cell !== "" || row.length) endRow();
  return rows;
}

// Undoes the formula guard that exports add (a leading ' before = + - @), so an exported file imports back unchanged.
const unguard = c => c.replace(/^'([=+\-@\t\r])/, "$1");
const HEADER = /^(names?|guests?|party|parties|guest names?)$/i;

// Turns pasted/CSV text into rows { guests, note } or { error, row } (row numbers start at 1). The cell "note: …" is the note.
export function parseImport(text) {
  let table;
  try { table = parseTable(text); } catch (e) { return { error: e.message, rows: [] }; }
  if (table.length && table[0].length === 1 && HEADER.test(table[0][0].trim())) table = table.slice(1);
  if (table.length > MAX_IMPORT_ROWS) return { error: `At most ${MAX_IMPORT_ROWS} parties can be added at once.`, rows: [] };
  const rows = table.map((cells, i) => {
    const noteCells = cells.filter(c => /^\s*note\s*:/i.test(c));
    const names = cells.filter(c => c.trim() && !/^\s*note\s*:/i.test(c)).map(unguard);
    const res = parseParty(names.join("\n"), noteCells.map(c => c.replace(/^\s*note\s*:\s*/i, "")).join(" "));
    return res.error ? { error: res.error.replace(/^Please enter at least one name\.$/, "No names in this row."), row: i + 1 } : { ...res, row: i + 1 };
  });
  return { rows };
}

// All parties with their guests and spellings, in the admin order.
export async function listParties(db) {
  const [{ results: ps }, { results: gs }, { results: ss }] = await Promise.all([
    db.prepare("SELECT id, note, reopened_until FROM parties ORDER BY position, created_at, id").all(),
    db.prepare("SELECT id, party_id, name FROM guests ORDER BY position, id").all(),
    db.prepare("SELECT guest_id, spelling FROM guest_spellings ORDER BY id").all(),
  ]);
  const spell = new Map();
  for (const s of ss) (spell.get(s.guest_id) ?? spell.set(s.guest_id, []).get(s.guest_id)).push(s.spelling);
  const byParty = new Map();
  for (const g of gs) (byParty.get(g.party_id) ?? byParty.set(g.party_id, []).get(g.party_id)).push({ id: g.id, name: g.name, spellings: spell.get(g.id) ?? [] });
  return ps.map(p => ({ id: p.id, note: p.note, reopenedUntil: p.reopened_until, guests: byParty.get(p.id) ?? [] }));
}

// Every name key (names and spellings) used by parties other than `exceptId`, as Map key -> display name.
export async function takenKeys(db, exceptId = "") {
  const { results } = await db.prepare(
    `SELECT g.name_key AS k, g.name AS n FROM guests g WHERE g.party_id != ?1
     UNION SELECT s.spelling_key, s.spelling FROM guest_spellings s JOIN guests g ON g.id = s.guest_id WHERE g.party_id != ?1`).bind(exceptId).all();
  return new Map(results.map(r => [r.k, r.n]));
}

// All the lookup keys one parsed party answers to.
const keysOf = guests => guests.flatMap(g => [g.name, ...g.spellings]).map(normalizeName);
// The first key of this party that another party already answers to, as a message, or "".
function clash(guests, taken) {
  for (const g of guests) for (const n of [g.name, ...g.spellings]) {
    if (taken.has(normalizeName(n))) return `“${n}” is already used by another party, so the name lookup could not tell them apart.`;
  }
  return "";
}

// Statements that insert one guest (at `position`) and its spellings.
function insertGuest(db, partyId, g, position) {
  return [
    db.prepare("INSERT INTO guests (party_id, name, name_key, position) VALUES (?1, ?2, ?3, ?4)").bind(partyId, g.name, normalizeName(g.name), position),
    ...g.spellings.map(s => db.prepare(
      "INSERT INTO guest_spellings (guest_id, spelling, spelling_key) SELECT id, ?3, ?4 FROM guests WHERE party_id = ?1 AND position = ?2").bind(partyId, position, s, normalizeName(s))),
  ];
}

// Adds one party. Returns { id } or { error }.
export async function addParty(db, parsed, now) {
  const bad = clash(parsed.guests, await takenKeys(db));
  if (bad) return { error: bad };
  const id = newId();
  const { results } = await db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM parties").all();
  await db.batch([
    db.prepare("INSERT INTO parties (id, note, position, created_at) VALUES (?1, ?2, ?3, ?4)").bind(id, parsed.note, results[0].p, now),
    ...parsed.guests.flatMap((g, i) => insertGuest(db, id, g, i)),
  ]);
  return { id };
}

// Adds many parties at once (every row was already checked). Returns { added } or { error } with nothing saved.
export async function addParties(db, rows, now) {
  const taken = await takenKeys(db);
  const mine = new Map();
  for (const r of rows) {
    const bad = clash(r.guests, taken) || clash(r.guests, mine);
    if (bad) return { error: `Row ${r.row}: ${bad}` };
    for (const k of keysOf(r.guests)) mine.set(k, true);
  }
  const { results } = await db.prepare("SELECT COALESCE(MAX(position), 0) AS p FROM parties").all();
  const stmts = [];
  rows.forEach((r, n) => {
    const id = newId();
    stmts.push(db.prepare("INSERT INTO parties (id, note, position, created_at) VALUES (?1, ?2, ?3, ?4)").bind(id, r.note, results[0].p + 1 + n, now));
    r.guests.forEach((g, i) => stmts.push(...insertGuest(db, id, g, i)));
  });
  if (stmts.length) await db.batch(stmts);
  return { added: rows.length };
}

// Replaces a party's names and note. A guest whose name is kept (or renamed in the same place) keeps their saved answer.
export async function updateParty(db, partyId, parsed) {
  const { results: found } = await db.prepare("SELECT id FROM parties WHERE id = ?1").bind(partyId).all();
  if (!found.length) return { error: "That party no longer exists." };
  const bad = clash(parsed.guests, await takenKeys(db, partyId));
  if (bad) return { error: bad };
  const { results: old } = await db.prepare("SELECT id, name_key FROM guests WHERE party_id = ?1 ORDER BY position, id").bind(partyId).all();
  const keep = new Map(); // new guest index -> old guest id
  const used = new Set();
  parsed.guests.forEach((g, i) => { const o = old.find(o => !used.has(o.id) && o.name_key === normalizeName(g.name)); if (o) { used.add(o.id); keep.set(i, o.id); } });
  const spare = old.filter(o => !used.has(o.id)); // renamed in place: pair leftovers in order
  parsed.guests.forEach((g, i) => { if (!keep.has(i) && spare.length) keep.set(i, spare.shift().id); });
  const stmts = [db.prepare("UPDATE parties SET note = ?2 WHERE id = ?1").bind(partyId, parsed.note)];
  for (const o of spare) stmts.push(db.prepare("DELETE FROM guests WHERE id = ?1").bind(o.id));
  parsed.guests.forEach((g, i) => {
    if (keep.has(i)) stmts.push(db.prepare("UPDATE guests SET name = ?2, name_key = ?3, position = ?4 WHERE id = ?1").bind(keep.get(i), g.name, normalizeName(g.name), i));
  });
  stmts.push(db.prepare("DELETE FROM guest_spellings WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(partyId));
  parsed.guests.forEach((g, i) => {
    if (keep.has(i)) stmts.push(...g.spellings.map(s => db.prepare(
      "INSERT INTO guest_spellings (guest_id, spelling, spelling_key) VALUES (?1, ?2, ?3)").bind(keep.get(i), s, normalizeName(s))));
    else stmts.push(...insertGuest(db, partyId, g, i));
  });
  await db.batch(stmts);
  return { ok: true };
}

// Deletes a party with its guests, answers and history (they are removed by the foreign keys).
export async function deleteParty(db, partyId) {
  await db.batch([
    db.prepare("DELETE FROM guest_answers WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(partyId),
    db.prepare("DELETE FROM guest_spellings WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(partyId),
    db.prepare("DELETE FROM response_history WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM responses WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM guests WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM parties WHERE id = ?1").bind(partyId),
  ]);
}

// ---- CSV export (WS-SC-3): a cell that starts with = + - @ gets a leading ' so a spreadsheet never runs it. ----
// Guards one CSV cell and quotes it when needed.
export function csvCell(value) {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
// Joins cells into one CSV line.
export const csvLine = cells => cells.map(csvCell).join(",");

// The guest list as CSV that imports back: one row per party, one cell per guest ("Name | spelling"), then "note: …".
export function guestsCsv(parties) {
  return parties.map(p => csvLine([...p.guests.map(g => [g.name, ...g.spellings].join(" | ")), ...(p.note ? [`note: ${p.note}`] : [])])).join("\r\n") + "\r\n";
}
