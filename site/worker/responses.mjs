// Party overview and settings data for the admin page (WS-AD-3, WS-AD-4). `db` is a D1 binding; every statement is bound.
import { DEFAULT_DEADLINE, validDate } from "./deadline.mjs";
import { STEAK_OPTIONS, steakLabel, shuttleLabel } from "./rsvp.mjs";
import { lastConfirmations } from "./email.mjs";

export const MAX_REOPEN_DAYS = 60;
export const CONTACT_MAX_LINES = 5;
export const CONTACT_MAX_LENGTH = 200;
const ET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// "Mar 3, 4:15 PM ET" for a unix-seconds time, or "" for none.
export const whenLabel = t => t ? `${ET.format(new Date(t * 1000))} ET` : "";

// Every party with its guests, email and last change time, newest sign-up last. A party with registered false is an
// earlier guest-list row that has not signed up (it keeps its names and any old answers, which are not shown).
export async function loadOverview(db) {
  const mail = await lastConfirmations(db);
  const [{ results: ps }, { results: gs }] = await Promise.all([
    db.prepare("SELECT id, email, registered_at, updated_at, reopened_until, note, shuttle, attending FROM parties ORDER BY registered_at = 0, registered_at, position, created_at, id").all(),
    db.prepare("SELECT id, party_id, name, dietary, steak_temp FROM guests ORDER BY position, id").all(),
  ]);
  const byParty = new Map();
  for (const g of gs) (byParty.get(g.party_id) ?? byParty.set(g.party_id, []).get(g.party_id)).push({ id: g.id, name: g.name, dietary: g.dietary, steak: g.steak_temp });
  const parties = ps.map(p => ({ id: p.id, email: p.email, shuttle: p.shuttle, attending: p.attending ? "yes" : "no", note: p.note, registered: p.registered_at > 0, registeredAt: p.registered_at, updatedAt: p.updated_at, reopenedUntil: p.reopened_until, guests: byParty.get(p.id) ?? [], mail: mail.get(p.id) ?? null }));
  const signed = parties.filter(p => p.registered);
  const guests = signed.flatMap(p => p.guests);
  const yes = signed.filter(p => p.attending === "yes");
  return { parties, totals: {
    parties: signed.length, guests: guests.length, notSignedUp: parties.length - signed.length,
    attendingParties: yes.length, notAttendingParties: signed.length - yes.length,
    attending: yes.flatMap(p => p.guests).length, notAttending: signed.filter(p => p.attending === "no").flatMap(p => p.guests).length,
    shuttleYes: yes.filter(p => p.shuttle === "yes").flatMap(p => p.guests).length,
    shuttleNo: yes.filter(p => p.shuttle === "no").flatMap(p => p.guests).length, // no answer (an older RSVP) is not "no"
    steak: STEAK_OPTIONS.map(([k, label]) => ({ key: k, label, count: yes.flatMap(p => p.guests).filter(g => g.steak === k).length })).filter(s => s.key !== "none" || s.count > 0), // "I won't be having steak" shows only while an older RSVP still holds it
    withDietary: guests.filter(g => g.dietary).length } };
}

// The signed-up parties as CSV (WS-SC-3 formula guard): one row per guest.
export function partiesCsv(parties) {
  const head = csvLine(["Party", "Guest", "Attending", "Group shuttle July 12", "Steak temperature", "Dietary restrictions", "Party email", "Signed up (UTC)", "Last change (UTC)", "Reopened until (UTC)"]);
  const iso = t => t ? new Date(t * 1000).toISOString() : "";
  const rows = parties.filter(p => p.registered).flatMap((p, i) => p.guests.map(g => csvLine([i + 1, g.name, p.attending === "no" ? "No" : "Yes", p.attending === "yes" ? shuttleLabel(p.shuttle) : "", steakLabel(g.steak), g.dietary, p.email,
    iso(p.registeredAt), iso(p.updatedAt), iso(p.reopenedUntil)])));
  return [head, ...rows].join("\r\n") + "\r\n";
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

// Deletes a party with its guests and history, including any answers from the earlier guest list (they go with the party).
export async function deleteParty(db, partyId) {
  await db.batch([
    db.prepare("DELETE FROM guest_answers WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(partyId),
    db.prepare("DELETE FROM guest_spellings WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(partyId),
    db.prepare("DELETE FROM response_history WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM responses WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM party_history WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM email_log WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM guests WHERE party_id = ?1").bind(partyId),
    db.prepare("DELETE FROM parties WHERE id = ?1").bind(partyId),
  ]);
}

// Reopens one party for a number of days from now (1 to 60), or closes it again with 0. Returns { ok } or { error }.
export async function reopenParty(db, partyId, days, now) {
  if (!Number.isInteger(days) || days < 0 || days > MAX_REOPEN_DAYS) return { error: `Choose 0 to ${MAX_REOPEN_DAYS} days.` };
  const { results } = await db.prepare("SELECT id FROM parties WHERE id = ?1").bind(partyId).all();
  if (!results.length) return { error: "That party no longer exists." };
  await db.prepare("UPDATE parties SET reopened_until = ?2 WHERE id = ?1").bind(partyId, days ? now + days * 86400 : 0).run();
  return { ok: true };
}

// ---- Settings (WS-AD-4): `rsvp_deadline` (YYYY-MM-DD) and `contact_lines` (lines, newline-separated). ----
// Cleans the contact lines: at most 5 lines of 200 characters, no control characters, blank lines dropped.
export function cleanContact(text) {
  const lines = String(text ?? "").split(/\r\n|\r|\n/).map(s => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  if (lines.length > CONTACT_MAX_LINES) return { error: `Use at most ${CONTACT_MAX_LINES} contact lines.` };
  if (lines.some(l => [...l].length > CONTACT_MAX_LENGTH)) return { error: `Each contact line can be at most ${CONTACT_MAX_LENGTH} characters.` };
  return { lines };
}

// The saved settings, with the default deadline when none was saved.
export async function loadSettings(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key IN ('rsvp_deadline', 'contact_lines')").all();
  const m = new Map(results.map(r => [r.key, r.value]));
  const d = m.get("rsvp_deadline");
  return { deadline: validDate(d) ? d : DEFAULT_DEADLINE, contactLines: (m.get("contact_lines") ?? "").split("\n").filter(Boolean) };
}

// Saves the deadline and contact lines. Returns { ok } or { error }.
export async function saveSettings(db, { deadline, contact }) {
  if (!validDate(deadline) || deadline < "2026-12-01" || deadline > "2028-12-31") return { error: "Please enter the deadline as a real date (2026 to 2028)." };
  const c = cleanContact(contact);
  if (c.error) return c;
  const put = (k, v) => db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(k, v);
  await db.batch([put("rsvp_deadline", deadline), put("contact_lines", c.lines.join("\n"))]);
  return { ok: true };
}
