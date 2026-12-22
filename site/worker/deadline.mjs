// The RSVP deadline and reopen rule (WS-RS-5). Times are unix seconds.
export const DEFAULT_DEADLINE = "2027-03-15"; // a setting in D1 (`rsvp_deadline`) overrides it; closes at 11:59 pm US Eastern that day
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const ET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
// Splits a moment into its US Eastern calendar parts (year, month, day, hour, minute, second).
const etParts = ms => Object.fromEntries(ET.formatToParts(new Date(ms)).map(p => [p.type, p.value]));

// True for a real calendar date written YYYY-MM-DD.
export const validDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().startsWith(s);

// The last second (23:59:59 US Eastern) of the deadline day, as unix seconds.
export function deadlineEnd(dateStr) {
  if (!validDate(dateStr)) throw new Error("bad deadline date");
  const [y, m, d] = dateStr.split("-").map(Number);
  for (const hours of [4, 5]) { // EDT, then EST
    const ms = Date.UTC(y, m - 1, d, 23, 59, 59) + hours * 3600_000;
    const p = etParts(ms);
    if (Number(p.year) === y && Number(p.month) === m && Number(p.day) === d && p.hour === "23" && p.minute === "59" && p.second === "59") return ms / 1000;
  }
  throw new Error("no such time");
}

// Open until the end of the deadline day, or while this party is reopened (reopenedUntil > now).
export function rsvpOpen({ now, deadline = DEFAULT_DEADLINE, reopenedUntil = 0 }) {
  return now <= deadlineEnd(deadline) || reopenedUntil > now;
}

// "March 15" for the closed message.
export function deadlineLabel(dateStr) {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}
