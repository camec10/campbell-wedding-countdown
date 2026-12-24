// HTML for the admin pages (WS-AD-1 to WS-AD-4). Pure functions returning page bodies.
// Every name, email and dietary note goes through esc(): it is text, never HTML (WS-SC-3).
import { esc } from "./layout.mjs";
import { whenLabel, MAX_REOPEN_DAYS } from "./responses.mjs";
import { steakLabel, shuttleLabel } from "./rsvp.mjs";

// Fixed notices shown after an action (never text taken from the address bar).
export const NOTICES = { deleted: "Party deleted.",
  reopened: "Party reopened.", closed: "Party closed again.", settings: "Settings saved.", passcode: "Passcode saved.", details: "Saved.", emails: "Emails saved.", test_sent: "Test email sent. Check your inbox.", test_failed: "The test email did not go out. Check that the email key is set and the sending domain is verified.", test_limit: "Test emails are limited for today.", resent: "Confirmation email sent.", resend_failed: "The confirmation email did not go out. Check the Emails screen.", imported_details: "Details imported." };

// Top bar linking the admin screens.
export const bar = current => `<nav class="admin-bar" aria-label="Admin">${[["parties", "Parties"], ["details", "Site details"], ["photos", "Photos"], ["emails", "Emails"], ["settings", "Settings"], ["passcode", "Passcode"], ["sign-out", "Sign out"]].map(([k, t]) =>
  `<a href="/api/admin/${k}"${current === k ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;

// The admin Sign out screen (WS-GT-9): the main button ends the admin's Cloudflare Access sign-in; the guest sign-out is offered below, labelled as separate.
export const signOutAdminPage = () => `<h1 class="page-title">Sign out</h1>
${bar("sign-out")}
<section class="admin-panel">
<p>Sign out of the admin (Cloudflare Access). You will need to sign in again to open any admin screen.</p>
<p><a class="button small" href="/cdn-cgi/access/logout">Sign out of the admin</a></p>
</section>
<section class="admin-panel">
<h2>Guest passcode on this device</h2>
<p class="hint">This is separate. It only signs this browser out of the guest website, so you can see the passcode page again. You stay signed in to the admin.</p>
<form id="guest-sign-out" method="post" action="/api/sign-out"></form>
<p><button class="button small" type="submit" form="guest-sign-out">Sign out of the guest website</button></p>
</section>`;

// A bare message page (not signed in, not set up, not found).
export const messagePage = (title, text) => `<h1 class="page-title">${esc(title)}</h1><p>${esc(text)}</p>`;

// What happened to a party's latest confirmation email, with a button to send it again after a failure (WS-RS-16).
function mailLine(p) {
  if (!p.registered || !p.mail) return "";
  const when = esc(whenLabel(p.mail.at));
  if (p.mail.status === "sent") return `<br><span class="hint">Confirmation emailed ${when}</span>`;
  const why = p.mail.status === "failed" ? "Confirmation email failed" : "Confirmation email not sent (limit)";
  return `<br><span class="form-error">${why} ${when}</span><form method="post" action="/api/admin/parties/resend" class="reopen-form"><input type="hidden" name="id" value="${esc(p.id)}"><button class="button small" type="submit">Send it again</button></form>`;
}

// The row length of each of n total tiles, so no row holds one tile. A number is the widest row allowed: rows of near-equal length. "phone" makes rows of two and, for an odd count, one row of three.
export function rowLengths(n, max) {
  let rows;
  if (max === true) rows = n < 4 ? [n] : [...Array((n - 3 * (n % 2)) / 2).fill(2), ...(n % 2 ? [3] : [])];
  else { const r = Math.ceil(n / max); rows = Array.from({ length: r }, (_, i) => Math.floor(n / r) + (i < n % r ? 1 : 0)); }
  return rows.flatMap(len => Array(len).fill(len));
}

// The Parties screen (WS-AD-3): totals, one row per party with its guests, steak temperatures and dietary notes, reopen and delete.
export function partiesPage({ overview, notice = "", error = "" }) {
  const { parties, totals: t } = overview;
  // A party's label is its number in the CSV export plus its first guest, such as "1 · Sam Rivera"; a row from the earlier guest list has no number.
  let n = 0;
  const label = p => (p.registered ? `${++n} · ` : "") + (p.guests[0]?.name ?? "");
  const labelled = parties.map(p => ({ p, name: label(p) }));
  const rows = labelled.map(({ p, name }) => {
    const open = p.reopenedUntil ? `<br><span class="hint">Reopened until ${esc(whenLabel(p.reopenedUntil))}</span>` : "";
    const tag = (on, text) => `<span class="tag ${on ? "tag-yes" : "tag-no"}">${text}</span>`;
    const attend = !p.registered ? "" : tag(p.attending !== "no", p.attending === "no" ? "No" : "Yes");
    const shuttle = p.registered && p.attending !== "no" && shuttleLabel(p.shuttle) ? tag(p.shuttle === "yes", esc(shuttleLabel(p.shuttle))) : "";
    const inline = p.registered ? `<ul class="party-guests">${p.guests.map(g => `<li><strong>${esc(g.name)}</strong>${p.attending === "no" ? '<br><span class="hint">Party not attending</span>' : `<br>Steak: ${esc(steakLabel(g.steak) || "none chosen")}`}${g.dietary ? `<br>Dietary: ${esc(g.dietary)}` : ""}</li>`).join("")}</ul>` : "";
    return `<tr class="party-row" data-party="${esc(p.id)}">
<td data-label="Party"><strong class="party-name">${esc(name)}</strong>${p.registered ? "" : `<br><span class="hint">Has not signed up (from the earlier guest list)${p.guests.length > 1 ? `: ${esc(p.guests.map(g => g.name).join(", "))}` : ""}</span>`}${open}${inline}</td>
<td data-label="Guests">${p.guests.length}</td>
<td data-label="Attending">${attend}</td>
<td data-label="Shuttle">${shuttle}</td>
<td data-label="Email">${esc(p.email)}${mailLine(p)}</td>
<td data-label="Last change">${p.registered ? esc(whenLabel(p.updatedAt)) : ""}</td>
<td data-label="Actions"><details class="manage"><summary>Manage</summary><p class="hint">Reopen lets this party sign up or edit after the deadline for that many days; 0 closes it again.</p><form method="post" action="/api/admin/parties/reopen" class="reopen-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<label>Days <input name="days" type="number" min="0" max="${MAX_REOPEN_DAYS}" value="7" required></label>
<button class="button small" type="submit">Reopen</button></form>
<form method="post" action="/api/admin/parties/delete" class="delete-form">
<input type="hidden" name="id" value="${esc(p.id)}">
<button class="link-button danger" type="submit" data-confirm="Delete this party and everything saved for it?">Delete</button></form></details></td>
</tr>`;
  }).join("\n");
  // One row per guest of a signed-up party, grouped by party; a party that is not attending says so instead of a steak choice.
  const guestRows = labelled.filter(({ p }) => p.registered).flatMap(({ p, name }) => p.guests.map(g => `<tr class="guest-row" data-party="${esc(p.id)}">
<td data-label="Guest" class="g-name">${esc(g.name)}</td>
<td data-label="Party">${esc(name)}</td>
<td data-label="Steak"${p.attending === "no" ? ' class="no-label"' : ""}>${p.attending === "no" ? '<span class="hint">Party not attending</span>' : esc(steakLabel(g.steak) || "none chosen")}</td>
<td data-label="Dietary note">${g.dietary ? esc(g.dietary) : ""}</td>
</tr>`)).join("\n");
  // The totals are tiles in related order; each tile carries the length of its row at phone, tablet and desktop widths (rowLengths) so no row holds one tile.
  const tileList = [["Guests", t.guests], ["Parties attending", t.attendingParties], ["Parties not attending", t.notAttendingParties], ["Guests attending", t.attending], ["Shuttle: yes", t.shuttleYes], ["Shuttle: no", t.shuttleNo],
    ...t.steak.map(s => [s.key === "none" ? s.label : "Steak: " + s.label.toLowerCase(), s.count]), ["With dietary notes", t.withDietary]];
  const [ph, tb, dk] = [rowLengths(tileList.length, true), rowLengths(tileList.length, 5), rowLengths(tileList.length, 7)];
  const tiles = tileList.map(([name, n], i) => `<div class="ph${ph[i]} tb${tb[i]} dk${dk[i]}"><dt>${esc(name)}</dt><dd>${n}</dd></div>`).join("");
  return `<h1 class="page-title">Parties</h1>
${bar("parties")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}
<dl class="totals tiles">
${tiles}
</dl>
${t.notSignedUp ? `<p class="hint small-note">${t.notSignedUp} row${t.notSignedUp === 1 ? " is" : "s are"} from the earlier guest list and ${t.notSignedUp === 1 ? "has" : "have"} not signed up; they are not in the totals.</p>` : ""}
<div class="section-head"><h2 class="admin-subtitle">Parties</h2><a class="button small download" href="/api/admin/parties.xlsx">Download to Excel</a></div>
<table class="admin-table parties-table"><thead><tr><th>Party</th><th>Guests</th><th>Attending</th><th>Shuttle</th><th>Email</th><th>Last change</th><th>Actions</th></tr></thead><tbody>
${rows || '<tr><td colspan="7">Nobody has signed up yet.</td></tr>'}
</tbody></table>
<div class="section-head"><h2 class="admin-subtitle" id="guests-title">Guests</h2><button type="button" class="guests-toggle" id="guests-toggle" aria-expanded="false" aria-controls="guest-list" hidden>Show all guests</button></div>
<div class="guest-list" id="guest-list">
<div class="filter-note" id="guest-filter" role="status" hidden><span id="guest-filter-text"></span> <button type="button" class="link-button" id="guest-filter-clear">Show all</button></div>
<table class="admin-table guests-table"><thead><tr><th>Guest</th><th>Party</th><th>Steak</th><th>Dietary note</th></tr></thead><tbody>
${guestRows || '<tr><td colspan="4">No guests yet.</td></tr>'}
</tbody></table>
</div>`;
}

// The Settings screen (WS-AD-4): the RSVP deadline and the contact lines shown when RSVPs are closed.
export function settingsPage({ deadline, contactLines, notice = "", error = "" }) {
  return `<h1 class="page-title">Settings</h1>
${bar("settings")}
${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ""}<form method="post" action="/api/admin/settings" class="admin-form">
<p><label for="deadline">RSVP deadline (answers close at 11:59 pm US Eastern that day)</label><br><input id="deadline" name="deadline" type="date" value="${esc(deadline)}" required></p>
<p><label for="contact">Contact lines shown to guests once RSVPs are closed (one per line, up to 5, for example a phone number or an email)</label><br>
<textarea id="contact" name="contact" rows="5" maxlength="1200">${esc(contactLines.join("\n"))}</textarea></p>
<p><button class="button" type="submit">Save settings</button></p>
</form>`;
}
