// RSVP overview and settings data for the admin page (WS-AD-3, WS-AD-4). `db` is a D1 binding; every statement is bound.
import { DEFAULT_DEADLINE, validDate, deadlineEnd } from "./deadline.mjs";
import { csvLine } from "./guests.mjs";

export const MAX_REOPEN_DAYS = 60;
export const CONTACT_MAX_LINES = 5;
export const CONTACT_MAX_LENGTH = 200;
const ET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// "Mar 3, 4:15 PM ET" for a unix-seconds time, or "" for none.
export const whenLabel = t => t ? `${ET.format(new Date(t * 1000))} ET` : "";

// Every party with its guests' answers, dietary note and last change time, in admin order.
export async function loadOverview(db) {
  const [{ results: ps }, { results: gs }, { results: as }, { results: rs }] = await Promise.all([
    db.prepare("SELECT id, note, reopened_until FROM parties ORDER BY position, created_at, id").all(),
    db.prepare("SELECT id, party_id, name FROM guests ORDER BY position, id").all(),
    db.prepare("SELECT guest_id, attending FROM guest_answers").all(),
    db.prepare("SELECT party_id, dietary, updated_at FROM responses").all(),
  ]);
  const ans = new Map(as.map(a => [a.guest_id, a.attending === 1]));
  const resp = new Map(rs.map(r => [r.party_id, r]));
  const byParty = new Map();
  for (const g of gs) (byParty.get(g.party_id) ?? byParty.set(g.party_id, []).get(g.party_id)).push({ id: g.id, name: g.name, attending: ans.has(g.id) ? ans.get(g.id) : null });
  const parties = ps.map(p => ({ id: p.id, note: p.note, reopenedUntil: p.reopened_until, guests: byParty.get(p.id) ?? [],
    replied: resp.has(p.id), dietary: resp.get(p.id)?.dietary ?? "", updatedAt: resp.get(p.id)?.updated_at ?? 0 }));
  const people = parties.flatMap(p => p.guests);
  return { parties, totals: {
    parties: parties.length, partiesReplied: parties.filter(p => p.replied).length, partiesNoReply: parties.filter(p => !p.replied).length,
    people: people.length, attending: people.filter(g => g.attending === true).length,
    notAttending: people.filter(g => g.attending === false).length, noReply: people.filter(g => g.attending === null).length } };
}

// True from the start of the day two days before the deadline day until the deadline passes (WS-AD-3 highlight).
export function nudgeWindow(now, deadline) {
  const end = deadlineEnd(deadline);
  return now <= end && now >= end - 3 * 86400 + 1;
}

// The names of parties that have not replied, one party per line, for pasting into a nudge text.
export const nudgeNames = parties => parties.filter(p => !p.replied).map(p => p.guests.map(g => g.name).join(", ")).join("\n");

// The responses as CSV (WS-SC-3 formula guard): one row per guest.
export function responsesCsv(parties) {
  const head = csvLine(["Party", "Guest", "Answer", "Dietary (party)", "Last change (UTC)", "Reopened until (UTC)", "Note"]);
  const rows = parties.flatMap((p, i) => p.guests.map(g => csvLine([i + 1, g.name,
    g.attending === true ? "Attending" : g.attending === false ? "Not attending" : "No reply", p.dietary,
    p.updatedAt ? new Date(p.updatedAt * 1000).toISOString() : "", p.reopenedUntil ? new Date(p.reopenedUntil * 1000).toISOString() : "", p.note])));
  return [head, ...rows].join("\r\n") + "\r\n";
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
