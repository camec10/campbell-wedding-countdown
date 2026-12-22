// RSVP answers in D1 (WS-RS-2 to WS-RS-7). `db` is a D1 binding. Every statement is bound (?1, ?2 …), never built from input.
import { DEFAULT_DEADLINE, validDate, rsvpOpen, deadlineLabel } from "./deadline.mjs";
import { DIETARY_MAX } from "./rsvp-views.mjs";

// Loads a party's guests, saved answers, dietary note and reopen time, or null if it does not exist.
export async function loadParty(db, partyId) {
  const { results: p } = await db.prepare("SELECT id, reopened_until FROM parties WHERE id = ?1").bind(partyId).all();
  if (!p.length) return null;
  const { results: guests } = await db.prepare("SELECT id, name FROM guests WHERE party_id = ?1 ORDER BY position, id").bind(partyId).all();
  const { results: rows } = await db.prepare(
    "SELECT a.guest_id, a.attending FROM guest_answers a JOIN guests g ON g.id = a.guest_id WHERE g.party_id = ?1").bind(partyId).all();
  const { results: resp } = await db.prepare("SELECT dietary FROM responses WHERE party_id = ?1").bind(partyId).all();
  const answers = Object.fromEntries(rows.map(r => [r.guest_id, r.attending === 1]));
  return { id: p[0].id, reopenedUntil: p[0].reopened_until, guests, answers, answered: resp.length > 0, dietary: resp[0]?.dietary ?? "" };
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

// Whether this party can still answer or edit now, plus the deadline's label and contact lines for messages.
export async function openStatus(db, party, now) {
  const deadline = await deadlineSetting(db);
  const open = rsvpOpen({ now, deadline, reopenedUntil: party.reopenedUntil });
  return { open, closedOn: deadlineLabel(deadline), deadline, contactLines: open ? [] : await contactLinesSetting(db) };
}

// Cleans the free-text box: line breaks as \n, no control characters, at most 800 characters.
export function cleanDietary(value) {
  if (value === undefined || value === null) return { ok: true, text: "" };
  if (typeof value !== "string") return { ok: false };
  const text = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  return [...text].length <= DIETARY_MAX ? { ok: true, text } : { ok: false };
}

// body is { answers: { [guestId]: boolean }, dietary } . Every guest of the party needs an answer; other keys are ignored.
export function checkAnswers(party, answers, dietary) {
  const clean = cleanDietary(dietary);
  const picked = {};
  for (const g of party.guests) {
    const v = answers?.[g.id];
    if (typeof v !== "boolean") return { error: "Please choose Will attend or Will not attend for everyone.", answers: picked, dietary: clean.text ?? "" };
    picked[g.id] = v;
  }
  if (!clean.ok) return { error: `Please keep the dietary note to ${DIETARY_MAX} characters.`, answers: picked, dietary: "" };
  return { answers: picked, dietary: clean.text };
}

// Replaces the party's answers and keeps a history row (WS-RS-6), in one batch.
export async function saveResponse(db, party, answers, dietary, now) {
  const stmts = [
    db.prepare("DELETE FROM guest_answers WHERE guest_id IN (SELECT id FROM guests WHERE party_id = ?1)").bind(party.id),
    ...party.guests.map(g => db.prepare("INSERT INTO guest_answers (guest_id, attending, answered_at) VALUES (?1, ?2, ?3)").bind(g.id, answers[g.id] ? 1 : 0, now)),
    db.prepare(`INSERT INTO responses (party_id, dietary, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)
                ON CONFLICT(party_id) DO UPDATE SET dietary = ?2, updated_at = ?3`).bind(party.id, dietary, now),
    db.prepare("INSERT INTO response_history (party_id, at, answers, dietary) VALUES (?1, ?2, ?3, ?4)")
      .bind(party.id, now, JSON.stringify(party.guests.map(g => ({ guest_id: g.id, attending: answers[g.id] }))), dietary),
  ];
  await db.batch(stmts);
}
