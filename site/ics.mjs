// "Add to calendar" files (WS-PG-3): one .ics per event, in the Europe/Rome time zone. Pure, no file access.
const fold = line => { const out = []; let rest = line; while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = " " + rest.slice(74); } out.push(rest); return out.join("\r\n"); };
// Escapes text for an iCalendar value.
const text = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// "2027-07-12T17:00" to "20270712T170000".
const stamp = s => s.replace(/[-:]/g, "") + (s.length === 16 ? "00" : "");
// Adds hours to a local "YYYY-MM-DDTHH:MM" time (calendar arithmetic only, no zone needed).
function plusHours(s, h) { const d = new Date(s + ":00Z"); d.setUTCHours(d.getUTCHours() + h); return d.toISOString().slice(0, 16); }

const ROME = ["BEGIN:VTIMEZONE", "TZID:Europe/Rome",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD", "END:VTIMEZONE"];

// The .ics text for one event: { id, name, start, end?, venue?, address?, notes?, attire? }.
export function eventIcs(e, domain = "thecampbellwedding2027.com") {
  const end = e.end || plusHours(e.start, 2);
  const where = [e.venue, e.address].filter(Boolean).join(", ");
  const notes = [e.notes, e.attire ? `Attire: ${e.attire}` : ""].filter(Boolean).join("\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Jenna and Cameron//Wedding//EN", "CALSCALE:GREGORIAN", ...ROME,
    "BEGIN:VEVENT", `UID:${e.id}@${domain}`, "DTSTAMP:20261201T000000Z",
    `DTSTART;TZID=Europe/Rome:${stamp(e.start)}`, `DTEND;TZID=Europe/Rome:${stamp(end)}`, `SUMMARY:${text(e.name)}`,
    ...(where ? [`LOCATION:${text(where)}`] : []), ...(notes ? [`DESCRIPTION:${text(notes)}`] : []), "END:VEVENT", "END:VCALENDAR"];
  return lines.map(fold).join("\r\n") + "\r\n";
}
