// RSVP emails (WS-RS-9, WS-RS-10, WS-RS-13 to WS-RS-16, WS-SC-6): a confirmation to the party and a notice to the couple, sent through Resend.
// Bindings: the Worker secret RESEND_API_KEY (never in Git). Nothing here throws into the RSVP: a failed or refused email is only recorded.
import { HOME, CELEBRATION } from "../content/site.mjs";
import { validEmail, steakLabel, normalizeEmail } from "./rsvp.mjs";
import { deadlineSetting, contactLinesSetting } from "./rsvp.mjs";
import { deadlineLabel } from "./deadline.mjs";
import { SITE_TITLE } from "../pages.mjs";
import { esc } from "./security.mjs";

// Sends from a subdomain of the site's domain, so the site's own DNS records are left alone (the address is made, not written out, WS-INV-3).
export const MAIL_DOMAIN = "send.thecampbellwedding2027.com";
export const SITE_URL = "https://thecampbellwedding2027.com";
export const FROM = `${SITE_TITLE} <${"rsvp"}@${MAIL_DOMAIN}>`;
export const SUBJECTS = {
  new: `Your RSVP for ${SITE_TITLE}`,
  changed: "Your RSVP has been updated",
  test: "Test: your RSVP confirmation",
};

// Limits (WS-RS-15), well inside Resend's free plan of 100 a day and 3,000 a month (WS-INV-7).
export const LIMITS = { partyDay: 5, addressDay: 5, day: 80, month: 2500, testDay: 5, coupleBurstSeconds: 600 };

// The editable wording (WS-RS-14) and its defaults. The placeholders {{deadline}} and {{link}} are filled in when the email is made.
export const WORDING_KEYS = ["intro", "closing", "signoff"];
export const WORDING_MAX = 1000;
export const DEFAULT_WORDING = {
  intro: `Thank you for registering your party for our wedding celebration in ${CELEBRATION.place}, ${CELEBRATION.dates}. Here is what we have for you:`,
  closing: "You can look at your answers or change them until {{deadline}} at {{link}}. We are so happy you are coming!",
  signoff: `With love,\n${HOME.names.join(" & ")}`,
};
// The closing as it was before the exclamation mark: a saved copy of it is the old default, not wording Jenna chose, so it gets the new one.
const OLD_DEFAULT_CLOSING = "You can look at your answers or change them until {{deadline}} at {{link}}. We are so happy you are coming.";
export const NOTIFY_MAX = 4;

// A party that is not attending (WS-RS-13): the same wording with “registering” turned into “responding” and no “so happy you are coming”.
// The standard wording gets a purpose-written decline version; wording Jenna has changed in the admin is kept and only has those two phrases adjusted.
export const DECLINE_WORDING = {
  intro: `Thank you for responding to our wedding celebration in ${CELEBRATION.place}, ${CELEBRATION.dates}. Here is what we have for you:`,
  closing: "You can look at your answer or change it until {{deadline}} at {{link}}.",
};
export function declineWording(w) {
  const adjust = (v) => v.replace(/Thank you for registering/g, "Thank you for responding").replace(/[ \t]*We are so happy you are coming[.!]?/g, "").trim();
  return { ...w,
    intro: w.intro === DEFAULT_WORDING.intro ? DECLINE_WORDING.intro : adjust(w.intro),
    closing: w.closing === DEFAULT_WORDING.closing ? DECLINE_WORDING.closing : adjust(w.closing) };
}

// One clean line: control characters (including line breaks) removed, spaces squeezed, limited in length (WS-SC-6).
export const oneLine = (s, max = 200) => [...String(s ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, " ").replace(/\s+/gu, " ").trim()].slice(0, max).join("");
// A guest's name as it may appear in an email: one line, with any web address broken so no mail program makes it a link.
export const emailName = s => oneLine(s, 100).replace(/https?:\/\//gi, "").replace(/www\./gi, "");
// Paragraph text for wording: line breaks kept, other control characters removed.
const paragraphs = s => String(s ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();

// The saved wording with defaults for anything not saved.
export async function loadWording(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key LIKE 'email_%'").all();
  const m = new Map(results.map(r => [r.key, r.value]));
  const wording = Object.fromEntries(WORDING_KEYS.map(k => [k, m.get(`email_${k}`) || DEFAULT_WORDING[k]]));
  if (wording.closing === OLD_DEFAULT_CLOSING) wording.closing = DEFAULT_WORDING.closing;
  const notify = (m.get("email_notify") ?? "").split("\n").filter(Boolean);
  const replyTo = m.get("email_reply_to") ?? "";
  return { wording, notify, replyTo, saved: Object.fromEntries(WORDING_KEYS.map(k => [k, m.get(`email_${k}`) ?? ""])) };
}

// Checks and cleans the email settings from the admin form. Returns { ok: {...rows to save} } or { error }.
export function cleanEmailSettings(body) {
  const rows = {};
  for (const k of WORDING_KEYS) {
    const v = paragraphs(body[k]);
    if ([...v].length > WORDING_MAX) return { error: `Keep each piece of wording to ${WORDING_MAX} characters.` };
    rows[`email_${k}`] = v;
  }
  const lines = String(body.notify ?? "").split(/\r\n|\r|\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length > NOTIFY_MAX) return { error: `Use at most ${NOTIFY_MAX} addresses for the couple’s notices.` };
  if (lines.some(l => !validEmail(l))) return { error: "Each notice address must be one valid email address, one per line." };
  rows.email_notify = [...new Set(lines.map(normalizeEmail))].join("\n");
  const reply = String(body.reply_to ?? "").trim();
  if (reply && !validEmail(reply)) return { error: "The reply-to address must be one valid email address." };
  rows.email_reply_to = reply;
  return { rows };
}
// Saves cleaned rows into the settings table.
export async function saveEmailSettings(db, rows) {
  const put = (k, v) => db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(k, v);
  await db.batch(Object.entries(rows).map(([k, v]) => put(k, v)));
}

// Fills {{deadline}} and {{link}} in wording; any other {{…}} is left as typed.
const fill = (text, ctx) => text.replace(/\{\{deadline\}\}/g, ctx.deadline).replace(/\{\{link\}\}/g, ctx.link);

// The facts both emails use: the deadline in words and the RSVP page address.
export async function emailContext(db, origin = SITE_URL) {
  const d = await deadlineSetting(db);
  return { deadline: `${deadlineLabel(d)}, ${d.slice(0, 4)}`, link: `${origin}/rsvp`, contactLines: await contactLinesSetting(db) };
}

// The confirmation to a party (WS-RS-13): { subject, text, html }. Guest text is plain text only; dietary notes are never copied in (WS-SC-3, WS-RS-15).
export function confirmationEmail({ guests, attending = "yes", wording, ctx, isNew }) {
  if (attending === "no") wording = declineWording(wording);
  const lines = guests.map(g => ({ name: emailName(g.name), steak: attending === "no" ? "Not Attending" : steakLabel(g.steak) || "no steak choice", note: Boolean(String(g.dietary ?? "").trim()) }));
  const intro = fill(wording.intro, ctx), closing = fill(wording.closing, ctx), signoff = fill(wording.signoff, ctx);
  const footer = "You are getting this because this address was used to register a party on our wedding website. If that was not you, you can ignore this email.";
  const contact = ctx.contactLines.map(l => oneLine(l));
  const text = [intro, "", ...lines.map(l => `• ${l.name}: ${l.steak}${l.note ? " (Dietary note saved)" : ""}`), "", closing, "", signoff, "", "—", footer, ...contact].join("\n");
  const e = esc;
  // In the HTML the RSVP address becomes a link with words; the plain text keeps the address itself.
  const linkTag = `<a href="${e(ctx.link)}" style="color:#3E3E3E">our RSVP page</a>`;
  const p = s => s.split(/\n{2,}/).map(x => `<p style="margin:0 0 16px">${e(x).replace(/\n/g, "<br>").split(e(ctx.link)).join(linkTag)}</p>`).join("");
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#ffffff"><div style="max-width:560px;margin:0 auto;padding:32px 20px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.6;color:#3E3E3E">
<p style="margin:0 0 24px;text-align:center;font-size:30px;line-height:1.2;font-style:italic">${e(SITE_TITLE)}</p>
${p(intro)}
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 20px">${lines.map(l => `<tr><td style="padding:8px 0;border-top:1px solid #dddddd">${e(l.name)}</td><td style="padding:8px 0 8px 12px;border-top:1px solid #dddddd;text-align:right">${e(l.steak)}${l.note ? "<br><span style=\"font-size:14px\">Dietary note saved</span>" : ""}</td></tr>`).join("")}</table>
${p(closing)}${p(signoff)}
<p style="margin:24px 0 0;border-top:1px solid #dddddd;padding-top:12px;font-size:13px;color:#555555">${e(footer)}${contact.map(c => `<br>${e(c)}`).join("")}</p>
</div></body></html>`;
  return { subject: isNew ? SUBJECTS.new : SUBJECTS.changed, text, html };
}

// Describes what changed between a saved party and a checked submission, for the couple (WS-RS-10). No dietary text, no email address.
export function describeChange(before, after) {
  const out = [];
  const old = new Map(before.guests.map(g => [Number(g.id), g]));
  const kept = new Set(after.guests.filter(g => g.id !== null).map(g => g.id));
  for (const g of after.guests) {
    const o = g.id === null ? null : old.get(g.id);
    if (!o) out.push(`Added ${emailName(g.name)} (${after.attending === "no" ? "not attending" : steakLabel(g.steak)})`);
    else {
      if (o.name !== g.name) out.push(`Renamed ${emailName(o.name)} to ${emailName(g.name)}`);
      if (after.attending !== "no" && o.steak !== g.steak) out.push(`${emailName(g.name)}: steak ${steakLabel(o.steak) || "none"} → ${steakLabel(g.steak)}`);
      if ((o.dietary ?? "") !== g.dietary) out.push(`${emailName(g.name)}: dietary note changed`);
    }
  }
  for (const g of before.guests) if (!kept.has(Number(g.id))) out.push(`Removed ${emailName(g.name)}`);
  if ((before.attending ?? "yes") !== (after.attending ?? "yes")) out.push(after.attending === "no" ? "Party is now not attending" : "Party is now attending");
  if ((before.shuttle ?? "") !== (after.shuttle ?? "")) out.push(`Group shuttle: ${after.shuttle || "not asked"}`);
  if (normalizeEmail(before.email) !== normalizeEmail(after.email)) out.push("Party email changed");
  return out;
}

// A list of names as one phrase: "A", "A and B", "A, B and C".
const nameList = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

// The notice to the couple (WS-RS-10): a subject and opening line with the guests' names and whether the party accepted or declined, what changed, and the admin link.
// Never a dietary note or a guest email. The names in the subject are cleaned like any header value (WS-SC-6).
export function coupleEmail({ guests, changes, isNew, adminUrl, attending = "yes" }) {
  const names = guests.map(g => emailName(g.name));
  const answer = attending === "no" ? "declined" : "accepted";
  const who = nameList(names);
  const text = [`${who} ${answer}.`, isNew ? `A party of ${names.length} signed up:` : "A party changed its answers:", ...names.map(n => `• ${n}`),
    ...(isNew ? [] : ["", "What changed:", ...changes.map(c => `• ${c}`)]), "", `See every response: ${adminUrl}`].join("\n");
  const html = `<!doctype html><html lang="en"><body style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#3E3E3E;max-width:560px;margin:0 auto;padding:24px 20px;overflow-wrap:anywhere">${text.split("\n\n").map(b => `<p>${esc(b).replace(/\n/g, "<br>")}</p>`).join("")}</body></html>`.replace(esc(adminUrl), `<a href="${esc(adminUrl)}">open the Parties page</a>`);
  const subject = oneLine(`${isNew ? "RSVP" : "RSVP changed"}: ${who} ${answer}`, 150);
  return { subject, text, html };
}

// A salted hash of an address, so the log can count per address without keeping it.
export async function addressKey(salt, address) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`email|${salt}|${normalizeEmail(address)}`));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, "0")).join("");

// Sends one message through Resend's HTTP API (or deps.sendEmail in tests). Returns { ok } or { ok: false, detail } with a short code only.
export async function sendMail(env, msg, deps = {}) {
  if (deps.sendEmail) return deps.sendEmail(msg);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": msg.id },
      body: JSON.stringify({ from: FROM, to: [msg.to], subject: msg.subject, text: msg.text, html: msg.html, ...(msg.replyTo ? { reply_to: msg.replyTo } : {}) }),
    });
    return res.ok ? { ok: true } : { ok: false, detail: `http_${res.status}` };
  } catch (e) { return { ok: false, detail: e?.name === "TimeoutError" ? "timeout" : "network" }; }
}

// Counts log rows since a time, optionally for one party, address or kind. Only attempts that reached the provider (sent or failed) count.
async function countSince(db, since, { partyId, toKey, kind } = {}) {
  const w = ["at > ?1", "status IN ('sent', 'failed')"], args = [since];
  if (partyId !== undefined) { args.push(partyId); w.push(`party_id = ?${args.length}`); }
  if (toKey !== undefined) { args.push(toKey); w.push(`to_key = ?${args.length}`); }
  if (kind !== undefined) { args.push(kind); w.push(`kind = ?${args.length}`); }
  const { results } = await db.prepare(`SELECT COUNT(*) AS n FROM email_log WHERE ${w.join(" AND ")}`).bind(...args).all();
  return results[0].n;
}
const record = (db, row) => db.prepare("INSERT INTO email_log (id, at, kind, party_id, to_key, status, detail) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)").bind(row.id, row.at, row.kind, row.partyId ?? "", row.toKey ?? "", row.status, row.detail ?? "").run();

// Tries one email under the limits (WS-RS-15) and records the outcome. `force` skips the per-party and per-address caps (the admin's own resend).
// Returns the status: sent, failed, skipped_limit or skipped_burst.
export async function deliver(env, deps, { kind, partyId = "", to, subject, text, html, replyTo = "", now, force = false }) {
  const db = env.DB, id = newId();
  const toKey = await addressKey(env.VISITOR_SALT, to);
  const skip = async (status, detail) => { await record(db, { id, at: now, kind, partyId, toKey, status, detail }); return status; };
  const day = now - 86400;
  if (kind === "test" && await countSince(db, day, { kind: "test" }) >= LIMITS.testDay) return skip("skipped_limit", "limit_test");
  if (!force && kind === "party") {
    if (await countSince(db, day, { partyId, kind: "party" }) >= LIMITS.partyDay) return skip("skipped_limit", "limit_party");
    if (await countSince(db, day, { toKey }) >= LIMITS.addressDay) return skip("skipped_limit", "limit_address");
  }
  if (await countSince(db, day) >= LIMITS.day) return skip("skipped_limit", "limit_day");
  if (await countSince(db, now - 30 * 86400) >= LIMITS.month) return skip("skipped_limit", "limit_month");
  const res = await sendMail(env, { id, to, subject, text, html, replyTo }, deps);
  await record(db, { id, at: now, kind, partyId, toKey, status: res.ok ? "sent" : "failed", detail: res.ok ? "" : res.detail ?? "error" });
  await db.prepare("DELETE FROM email_log WHERE at < ?1").bind(now - 90 * 86400).run();
  return res.ok ? "sent" : "failed";
}

// Sends the emails for one save (WS-RS-13, WS-RS-10). before: the party as it was (null for a new sign-up); after: the checked submission { email, guests }.
// Never throws: a failure here must not undo the sign-up (WS-RS-9).
export async function notifySave(env, deps, { origin, partyId, before, after, now }) {
  try {
    if (!env.RESEND_API_KEY && !deps.sendEmail) return;
    const isNew = !before || !before.registered;
    const changes = isNew ? [] : describeChange(before, after);
    if (!isNew && !changes.length) return;
    const cfg = await loadWording(env.DB);
    const ctx = await emailContext(env.DB, origin);
    const replyTo = cfg.replyTo;
    const mail = confirmationEmail({ guests: after.guests, attending: after.attending, wording: cfg.wording, ctx, isNew });
    await deliver(env, deps, { kind: "party", partyId, to: after.email, ...mail, replyTo, now });
    // A burst of changes by one party sends the couple one notice in 10 minutes (WS-RS-10).
    if (cfg.notify.length && await countSince(env.DB, now - LIMITS.coupleBurstSeconds, { partyId, kind: "couple" })) {
      await record(env.DB, { id: newId(), at: now, kind: "couple", partyId, status: "skipped_burst", detail: "burst" });
      return;
    }
    for (const to of cfg.notify) {
      const note = coupleEmail({ guests: after.guests, attending: after.attending, changes, isNew, adminUrl: `${origin}/api/admin/parties` });
      await deliver(env, deps, { kind: "couple", partyId, to, ...note, now });
    }
  } catch { /* the sign-up is saved already; the admin screen shows what was or was not sent */ }
}

// The latest confirmation status of each party, for the admin Parties screen: Map(partyId -> { status, at }).
export async function lastConfirmations(db) {
  const { results } = await db.prepare("SELECT party_id, status, at FROM email_log WHERE kind = 'party' ORDER BY at, rowid").all();
  return new Map(results.map(r => [r.party_id, { status: r.status, at: r.at }]));
}
