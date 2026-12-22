// Mass update of the Site details (WS-AD-9): a ready-made AI prompt with the saved details inside, and a checked, previewed paste-back.
// Pure helpers. Nothing here reads or writes guests, RSVPs, contact lines or the passcode, so none of that can reach the prompt.
import { ICON_KEYS } from "../icons.mjs";
import { KEYS, FIELDS, LIMITS, ID_FROM, SECTIONS, cleanSection, withKnownIds } from "./details.mjs";

// The longest reply accepted, in characters (the same as the box on the page).
export const REPLY_MAX = 100000;
export const SECTION_TITLES = { story: "Home: Love Story", events: "Schedule", accommodation: "Guest Accommodation", party: "Wedding Party", vendors: "Vendors", attire: "Wedding Attire", things: "Things To Do", faqs: "FAQs" };
export const SECTION_ORDER = ["story", "events", "accommodation", "party", "vendors", "attire", "things", "faqs"];
const KINDS = { instagram: "empty, or an Instagram name like @ourflorist", date: "a date like 2027-07-12", time: "24-hour time like 17:00", url: "empty or a link starting with https://", icon: `empty (automatic, from the event name), "none" (no icon), or exactly one of: ${ICON_KEYS.join(", ")}`, long: "text; a blank line (\\n\\n) starts a new paragraph" };

// The saved rows as they go into the sample payload: only the fields the admin shows, plus the id where a row keeps one (event ids are made again from the date and name).
export function samplePayload(details, sections = SECTIONS) {
  return Object.fromEntries(SECTION_ORDER.filter(s => sections.includes(s)).map(section => [section, details[section].map(row => {
    const out = ID_FROM[section] ? { id: row.id } : {};
    for (const [key] of FIELDS[section]) out[key] = row[key] ?? "";
    return out;
  })]));
}

// What each section's fields mean and their limits, as bullet lines for the prompt.
const rules = section => FIELDS[section].map(([key, label, max, kind]) => `    - "${key}": ${label.split(" (")[0]}; at most ${max} characters${KINDS[kind] ? `; ${KINDS[kind]}` : ""}`).join("\n");

// The prompt Jenna copies into her assistant.
export function buildPrompt(details, shown = SECTIONS) {
  const order = SECTION_ORDER.filter(s => shown.includes(s));
  const sections = order.map(s => `  "${s}" (${SECTION_TITLES[s]}): a list of at most ${LIMITS[s]} row${LIMITS[s] === 1 ? "" : "s"}${s === "story" ? " (always one row)" : ""}. Fields of each row, all text:\n${rules(s)}${ID_FROM[s] ? `\n    - "id": keep the id of a row you keep; leave it out for a new row` : ""}`).join("\n");
  return `You are helping me update the details on our wedding website. Below is JSON with everything that can be edited, as it is saved now. I will tell you the changes I want. Reply with ONLY the updated JSON: no explanation before or after it, and a single code block is fine.

How to answer:
- Keep the same structure: an object with these lists: ${order.map(s => `"${s}"`).join(", ")}.
- A list you leave out stays exactly as it is on the site. A list you include REPLACES the saved one completely, so include every row you want to keep, not only the changed rows. An empty list removes everything in that section.
- Row order is the order shown on the site (events are sorted by date and time).
- Use plain text only. Do not use HTML. In text you can use **bold** and links written like [text](/schedule).
- In a FAQ answer, a paragraph that is only {{dress}} shows the dress-code list, only {{deadline}} shows the RSVP date and only {{contact}} shows the contact details; keep these placeholders where they are.
- Do not invent facts. If I have not told you something, leave the saved value as it is.
- Do not add phone numbers, email addresses, guest names or passwords.

Sections and limits:
${sections}

The details as saved now:

${JSON.stringify(samplePayload(details, shown), null, 2)}
`;
}

// Takes what was pasted back and returns the JSON text inside it: a code block or a little text around the object is accepted.
export function extractJson(text) {
  const t = String(text ?? "").trim();
  const fenced = /```(?:json|JSON)?\s*\n([\s\S]*?)```/.exec(t);
  const inner = (fenced ? fenced[1] : t).trim();
  if (inner.startsWith("{")) return inner;
  const a = inner.indexOf("{"), b = inner.lastIndexOf("}");
  return a >= 0 && b > a ? inner.slice(a, b + 1) : inner;
}

// Checks a pasted payload. Returns { sections: { name: cleanedList } } or { error }. Sections it does not mention are not touched. A row with no id but the name of a saved row keeps that row's id (WS-PH-7).
export function parsePayload(text, shown = SECTIONS, saved = {}) {
  if (String(text ?? "").length > REPLY_MAX) return { error: `That reply is too long (more than ${REPLY_MAX.toLocaleString("en-US")} characters). Ask your assistant for only the lists that change.` };
  let data;
  try { data = JSON.parse(extractJson(text)); } catch { return { error: "That isn’t valid JSON. Paste the whole reply from your assistant." }; }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "Expected an object with lists such as events, faqs and party." };
  const unknown = Object.keys(data).filter(k => !shown.includes(k));
  if (unknown.length) return { error: `Unknown section${unknown.length > 1 ? "s" : ""}: ${unknown.slice(0, 5).join(", ")}. Expected ${shown.join(", ")}.` };
  const sections = {};
  for (const section of SECTION_ORDER.filter(x => shown.includes(x))) {
    if (!(section in data)) continue;
    const res = cleanSection(section, withKnownIds(section, data[section], saved[section]));
    if (res.error) return { error: `${SECTION_TITLES[section]}: ${res.error}` };
    sections[section] = res.list;
  }
  if (!Object.keys(sections).length) return { error: "Nothing to update: expected at least one of " + shown.join(", ") + "." };
  return { sections };
}

// A short label for a row in the preview.
const label = (section, r) => section === "events" ? `${r.name} (${r.date} ${r.time})` : section === "story" ? (r.subtitle || "Love Story text") : String(r[FIELDS[section][0][0]] ?? "");
// A row without the parts that do not change what guests see (an event's id is made from its date and name).
const plain = (section, r) => JSON.stringify(FIELDS[section].map(([k]) => r[k] ?? ""));
const key = (section, r) => section === "story" ? "story" : ID_FROM[section] || section === "events" ? r.id : plain(section, r);

// What would change: for each section in the payload, { added, removed, changed, same } as lists of labels.
export function diffSections(details, sections) {
  const out = {};
  for (const [section, next] of Object.entries(sections)) {
    const prev = details[section] ?? [];
    const prevBy = new Map(prev.map(r => [key(section, r), r]));
    const nextKeys = new Set(next.map(r => key(section, r)));
    const d = { added: [], removed: [], changed: [], same: 0 };
    for (const r of next) {
      const old = prevBy.get(key(section, r));
      if (!old) d.added.push(label(section, r));
      else if (plain(section, old) !== plain(section, r)) d.changed.push(label(section, r));
      else d.same++;
    }
    for (const r of prev) if (!nextKeys.has(key(section, r))) d.removed.push(label(section, r));
    // A row without a stable id (things) that changed shows up as one removed and one added row; the order may also change.
    d.reordered = !d.added.length && !d.removed.length && !d.changed.length && prev.map(r => plain(section, r)).join("|") !== next.map(r => plain(section, r)).join("|");
    out[section] = d;
  }
  return out;
}
