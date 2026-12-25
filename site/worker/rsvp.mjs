// Party sign-up data in D1 (WS-RS-2 to WS-RS-7). `db` is a D1 binding. Every statement is bound (?1, ?2 …), never built from input.
import { normalizeName, MAX_NAME_LENGTH } from "./names.mjs";
import { DEFAULT_DEADLINE, validDate, rsvpOpen, deadlineLabel } from "./deadline.mjs";

export const MAX_GUESTS = 10;
export const MAX_EMAIL = 200;
export const DIETARY_MAX = 300;
// A whole answer that only says "no restrictions" ("None", "n/a", "No.", "Nope", "nothing") is not a note. Only the whole answer is matched,
// so "No shellfish" or "No nuts" always stay. Applied when notes are read, so rows saved before the Yes/No question are never rewritten.
const NO_NOTE = /^(?:none|no|nope|nil|nothing|n\/?a|not applicable|no restrictions?|no dietary restrictions?|no allergies|nothing to report|nope none)$/u;
export function isNoNote(text) {
  const s = String(text ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}/ ]+/gu, " ").replace(/\s+/gu, " ").trim();
  return s === "" || NO_NOTE.test(s);
}
export const realNote = text => isNoNote(text) ? "" : String(text).trim();
// The temperatures a guest can choose today. "none" was offered until Dec 23, 2026; RSVPs already saved with it still show its label, but it can no longer be chosen.
export const STEAK_CHOICES = [["rare", "Rare"], ["medium-rare", "Medium rare"], ["medium", "Medium"], ["medium-well", "Medium well"], ["well-done", "Well done"]];
export const STEAK_OPTIONS = [...STEAK_CHOICES, ["none", "I won't be having steak"]];
export const SHUTTLE_DATE = "July 12";
export const shuttleLabel = v => v === "yes" ? "Yes" : v === "no" ? "No" : "";
export const steakLabel = v => STEAK_OPTIONS.find(([k]) => k === v)?.[1] ?? "";

// A fresh opaque party id (32 hex characters).
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
// An email folded for matching: trimmed, lower case.
export const normalizeEmail = s => typeof s === "string" ? s.trim().toLowerCase() : "";
// A simple shape check: one @ with text on both sides, a dot in the domain, no spaces.
export const validEmail = s => typeof s === "string" && s.length <= MAX_EMAIL && /^[^\s@\u0000-\u001f\u007f]+@[^\s@.\u0000-\u001f\u007f]+(\.[^\s@.\u0000-\u001f\u007f]+)+$/.test(s);
// "jane.doe@example.com" as "j***@example.com", so a page never shows a whole address to someone who only knows a name.
export const maskEmail = s => { const [local, domain] = String(s).split("@"); return domain ? `${[...local][0] ?? ""}***@${domain}` : ""; };
// One clean line: control characters removed, spaces squeezed.
const oneLine = s => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/gu, " ").trim();

// Loads a party with its guests, or null if it does not exist.
export async function loadParty(db, partyId) {
  const { results: p } = await db.prepare("SELECT id, email, registered_at, reopened_until, shuttle, CASE attending WHEN 0 THEN 'no' ELSE 'yes' END AS attending FROM parties WHERE id = ?1").bind(partyId).all();
  if (!p.length) return null;
  const { results: rows } = await db.prepare("SELECT id, name, dietary, steak_temp AS steak FROM guests WHERE party_id = ?1 ORDER BY position, id").bind(partyId).all();
  const guests = rows.map(g => ({ ...g, dietary: realNote(g.dietary) }));
  return { id: p[0].id, email: p[0].email, registered: p[0].registered_at > 0, reopenedUntil: p[0].reopened_until, shuttle: p[0].shuttle, attending: p[0].attending, guests };
}

// The RSVP deadline date from the settings table, or the default if none is set.
export async function deadlineSetting(db) {
  const { results } = await db.prepare("SELECT value FROM settings WHERE key = 'rsvp_deadline'").all();
  return results.length && validDate(results[0].value) ? results[0].value : DEFAULT_DEADLINE;
}

// The contact lines the couple saved in the admin settings (WS-AD-4), or none.
export async function contactLinesSetting(db) {
  const { results } = await db.prepare("SELECT value FROM settings WHERE key = 'contact_lines'").all();
  return results.length ? results[0].value.split("\n").filter(Boolean) : [];
}

// Whether a party (or a new sign-up, party = null) can save now, plus the deadline's label and contact lines for messages.
export async function openStatus(db, party, now) {
  const deadline = await deadlineSetting(db);
  const open = rsvpOpen({ now, deadline, reopenedUntil: party?.reopenedUntil ?? 0 });
  return { open, closedOn: deadlineLabel(deadline), deadline, contactLines: open ? [] : await contactLinesSetting(db) };
}

// Reads a submission from a form body or JSON into { email, attending, shuttle, guests: [{ id, name, dietary, steak }], action }.
// A form has fields count, email, and per guest n/s/d plus i for an existing guest's id, and one attending and one shuttle field for the party; the buttons add or remove a row.
export function readSubmission(body, kind) {
  if (kind === "json") {
    const list = Array.isArray(body.guests) ? body.guests.slice(0, MAX_GUESTS + 1) : [];
    return { email: body.email, attending: body.attending, shuttle: body.shuttle, action: "", guests: list.map(g => ({ id: g?.id, name: g?.name, dietary: g?.dietary, restrict: g?.restrictions, steak: g?.steak })) };
  }
  const count = Math.min(MAX_GUESTS + 1, Math.max(0, parseInt(body.count, 10) || 0));
  let guests = Array.from({ length: count }, (_, i) => ({ id: body[`i${i}`], name: body[`n${i}`], dietary: body[`d${i}`], restrict: body[`x${i}`] ?? "", steak: body[`s${i}`] }));
  let action = "";
  if (body.remove !== undefined && /^\d+$/.test(body.remove)) { guests = guests.filter((_, i) => i !== Number(body.remove)); action = "remove"; }
  else if (body.add !== undefined) { guests.push({ id: "", name: "", dietary: "", steak: "" }); action = "add"; }
  return { email: body.email, attending: body.attending, shuttle: body.shuttle, guests, action };
}

// Checks a submission. `party` is the party being edited, or null for a new sign-up. Returns { email, guests } cleaned, or { error }.
export function checkSubmission(sub, party) {
  const guests = [];
  if (!sub.guests.length) return { error: "Please add at least one guest." };
  if (sub.guests.length > MAX_GUESTS) return { error: `A party can have at most ${MAX_GUESTS} guests. For a bigger group, please contact us.` };
  if (sub.attending !== "yes" && sub.attending !== "no") return { error: "Please say whether your party is attending." };
  const attending = sub.attending === "yes";
  const known = new Set((party?.guests ?? []).map(g => String(g.id)));
  const used = new Set();
  for (const g of sub.guests) {
    const name = oneLine(g.name);
    if (!name) return { error: "Please enter a name for every guest." };
    if ([...name].length > MAX_NAME_LENGTH) return { error: `Please keep each name to ${MAX_NAME_LENGTH} characters.` };
    let id = null;
    if (g.id !== undefined && g.id !== null && g.id !== "") {
      id = String(g.id);
      if (!known.has(id) || used.has(id)) return { error: "Something went wrong with that guest list. Please try again." };
      used.add(id);
    }
    if (!attending) { // a party that is not attending is asked no follow-up questions, and anything sent for them is dropped
      guests.push({ id: id === null ? null : Number(id), name, dietary: "", steak: "" });
      continue;
    }
    if (g.steak === undefined || g.steak === null || g.steak === "") return { error: `Please choose a steak temperature for ${name}. Every attending guest needs one; use the dietary restrictions box for anything we should know.` };
    if (!STEAK_CHOICES.some(([k]) => k === g.steak)) return { error: "Please choose one of the steak temperatures listed." };
    if (g.dietary !== undefined && g.dietary !== null && typeof g.dietary !== "string") return { error: "That dietary note could not be read." };
    let dietary = String(g.dietary ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
    // The yes/no answer. A JSON post may leave it out: then a note means yes and no note means no.
    const restrict = g.restrict === undefined || g.restrict === null ? (dietary ? "yes" : "no") : g.restrict;
    if (restrict !== "yes" && restrict !== "no") return { error: `Please say whether ${name} has any dietary restrictions. Choose Yes or No; this answer is required.` };
    if (restrict === "no") dietary = "";
    else if (isNoNote(dietary)) return { error: `You chose Yes for ${name}’s dietary restrictions. Please say what they are, or choose No if there are none.` };
    if ([...dietary].length > DIETARY_MAX) return { error: `Please keep each dietary note to ${DIETARY_MAX} characters.` };
    guests.push({ id: id === null ? null : Number(id), name, dietary, steak: g.steak });
  }
  // The shuttle is one answer for the party, asked only when the party is attending.
  if (attending && sub.shuttle !== "yes" && sub.shuttle !== "no") return { error: `Please say whether your party would like the group shuttle to the villa on ${SHUTTLE_DATE}. Choose Yes or No; this answer is required.` };
  const shuttle = attending ? sub.shuttle : "";
  let email = typeof sub.email === "string" ? sub.email.trim() : "";
  if (!email && party?.email) email = party.email; // left blank when editing: keep the address on file
  if (!email) return { error: "Please enter an email address for the party." };
  if (!validEmail(email)) return { error: "Please enter a valid email address, like name@example.com." };
  return { email, attending: attending ? "yes" : "no", shuttle, guests };
}

// Whether another party already uses this address (never says which).
export async function emailTaken(db, email, exceptPartyId = "") {
  const { results } = await db.prepare("SELECT id FROM parties WHERE email_key = ?1 AND id != ?2").bind(normalizeEmail(email), exceptPartyId).all();
  return results.length > 0;
}

const historyRow = (db, partyId, data, now) => db.prepare("INSERT INTO party_history (party_id, at, snapshot) VALUES (?1, ?2, ?3)")
  .bind(partyId, now, JSON.stringify({ email: data.email, attending: data.attending, shuttle: data.shuttle, guests: data.guests.map(g => ({ name: g.name, dietary: g.dietary, steak: g.steak })) }));

// Creates a party and its guests in one batch; returns the new party id.
export async function createParty(db, data, now) {
  const id = newId();
  await db.batch([
    db.prepare("INSERT INTO parties (id, created_at, email, email_key, registered_at, updated_at, shuttle, attending) VALUES (?1, ?2, ?3, ?4, ?2, ?2, ?5, ?6)").bind(id, now, data.email, normalizeEmail(data.email), data.shuttle, data.attending === "no" ? 0 : 1),
    ...data.guests.map((g, i) => db.prepare("INSERT INTO guests (party_id, name, name_key, position, dietary, steak_temp) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(id, g.name, normalizeName(g.name), i, g.dietary, g.steak)),
    historyRow(db, id, data, now),
  ]);
  return id;
}

// Replaces a party's email and guest list with the checked submission, keeping guests that have an id, in one batch.
export async function saveParty(db, party, data, now) {
  const keep = new Set(data.guests.filter(g => g.id !== null).map(g => g.id));
  await db.batch([
    db.prepare("UPDATE parties SET email = ?2, email_key = ?3, registered_at = CASE WHEN registered_at = 0 THEN ?4 ELSE registered_at END, updated_at = ?4, shuttle = ?5, attending = ?6 WHERE id = ?1").bind(party.id, data.email, normalizeEmail(data.email), now, data.shuttle, data.attending === "no" ? 0 : 1),
    ...party.guests.filter(g => !keep.has(g.id)).map(g => db.prepare("DELETE FROM guests WHERE id = ?1 AND party_id = ?2").bind(g.id, party.id)),
    ...data.guests.map((g, i) => g.id === null
      ? db.prepare("INSERT INTO guests (party_id, name, name_key, position, dietary, steak_temp) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(party.id, g.name, normalizeName(g.name), i, g.dietary, g.steak)
      : db.prepare("UPDATE guests SET name = ?3, name_key = ?4, position = ?5, dietary = ?6, steak_temp = ?7 WHERE id = ?1 AND party_id = ?2").bind(g.id, party.id, g.name, normalizeName(g.name), i, g.dietary, g.steak)),
    historyRow(db, party.id, data, now),
  ]);
}
