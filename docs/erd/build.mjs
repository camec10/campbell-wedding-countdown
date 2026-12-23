// Draws the database diagram for the README: node docs/erd/build.mjs
// Writes docs/erd/schema.svg (light) and docs/erd/schema-dark.svg (dark). Plain SVG, no dependencies.
// Structure only. Update TABLES when a migration in site/worker/migrations/ changes the schema.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = dirname(fileURLToPath(import.meta.url));
const RH = 25, HH = 44; // row and header height

// kind: rsvp | site | unused. Column: [name, type, badge]  badge = pk | fk | uq | "" 
const T = {
  guests: { x: 30, y: 120, w: 250, kind: "rsvp", note: "one row per person on the invitation", cols: [
    ["id", "INTEGER", "pk"], ["party_id", "TEXT", "fk"], ["name", "TEXT"], ["name_key", "TEXT"], ["position", "INTEGER"],
    ["dietary", "TEXT"], ["steak_temp", "TEXT"]] },
  parties: { x: 405, y: 100, w: 270, kind: "rsvp", note: "one row per invitation", cols: [
    ["id", "TEXT", "pk"], ["note", "TEXT"], ["position", "INTEGER"], ["email", "TEXT"], ["email_key", "TEXT"],
    ["attending", "INTEGER"], ["shuttle", "TEXT"], ["registered_at", "INTEGER"], ["updated_at", "INTEGER"], ["reopened_until", "INTEGER"], ["created_at", "INTEGER"]] },
  party_history: { x: 800, y: 120, w: 250, kind: "rsvp", note: "every save is kept", cols: [
    ["id", "INTEGER", "pk"], ["party_id", "TEXT", "fk"], ["at", "INTEGER"], ["snapshot", "TEXT"]] },
  email_log: { x: 405, y: 495, w: 270, kind: "site", note: "no address or guest text", cols: [
    ["id", "TEXT", "pk"], ["at", "INTEGER"], ["kind", "TEXT"], ["party_id", "TEXT"], ["to_key", "TEXT"], ["status", "TEXT"], ["detail", "TEXT"]] },
  photos: { x: 800, y: 495, w: 250, kind: "site", note: "pictures live in R2", cols: [
    ["id", "TEXT", "pk"], ["name", "TEXT", "uq"], ["slot", "TEXT"], ["position", "INTEGER"], ["alt", "TEXT"], ["type", "TEXT"],
    ["bytes", "INTEGER"], ["width", "INTEGER"], ["height", "INTEGER"], ["focus_x", "INTEGER"], ["focus_y", "INTEGER"], ["created_at", "INTEGER"]] },
  settings: { x: 30, y: 495, w: 250, kind: "site", note: "deadline, passcode hash", cols: [["key", "TEXT", "pk"], ["value", "TEXT"]] },
  lookup_attempts: { x: 30, y: 625, w: 250, kind: "site", note: "name-lookup rate limit", cols: [["visitor", "TEXT"], ["at", "INTEGER"], ["ok", "INTEGER"]] },
  unlock_attempts: { x: 30, y: 775, w: 250, kind: "site", note: "passcode rate limit", cols: [["visitor", "TEXT"], ["at", "INTEGER"], ["ok", "INTEGER"]] },
  guest_answers: { x: 30, y: 1000, w: 240, kind: "unused", note: "was guests", cols: [["guest_id", "INTEGER", "pk"], ["attending", "INTEGER"], ["answered_at", "INTEGER"]] },
  guest_spellings: { x: 290, y: 1000, w: 240, kind: "unused", note: "was guests", cols: [["id", "INTEGER", "pk"], ["guest_id", "INTEGER", "fk"], ["spelling", "TEXT"], ["spelling_key", "TEXT"]] },
  responses: { x: 550, y: 1000, w: 240, kind: "unused", note: "was parties", cols: [["party_id", "TEXT", "pk"], ["dietary", "TEXT"], ["created_at", "INTEGER"], ["updated_at", "INTEGER"]] },
  response_history: { x: 810, y: 1000, w: 240, kind: "unused", note: "was parties", cols: [["id", "INTEGER", "pk"], ["party_id", "TEXT", "fk"], ["at", "INTEGER"], ["answers", "TEXT"], ["dietary", "TEXT"]] },
};
const H = t => HH + t.cols.length * RH + 10;
const rowY = (t, c) => t.y + HH + t.cols.findIndex(x => x[0] === c) * RH + RH / 2;
const W = 1080, HT = 1000 + HH + 5 * RH + 10 + 76;

const themes = {
  light: { bg: "#fffaf6", dot: "#ecd9d3", card: "#ffffff", cardLine: "#e6d3cf", text: "#3a2a30", mute: "#9a8287", title: "#4a2c33", sub: "#8a6a72",
    rsvp: ["#c0707c", "#e3a3aa"], site: ["#6f5686", "#a48bb8"], unused: ["#9d9496", "#bcb4b6"], line: "#b76e79", soft: "#7c6a9c", badge: "#fbeeee", badgeText: "#a24d5b", shadow: "0.10", zone: "#f6ebe6", zoneLine: "#e6cfc9" },
  dark: { bg: "#1b1418", dot: "#2f2328", card: "#2a2026", cardLine: "#43333b", text: "#f3e6e8", mute: "#9c8890", title: "#f6dfe2", sub: "#b99aa2",
    rsvp: ["#b4616e", "#7e3f4b"], site: ["#7a62a0", "#53406f"], unused: ["#6a6064", "#4c4448"], line: "#e08a97", soft: "#a893cc", badge: "#46262e", badgeText: "#f0a9b3", shadow: "0.45", zone: "#221a1f", zoneLine: "#3a2c33" },
};

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function render(th) {
  const c = themes[th];
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${HT}" width="${W}" height="${HT}" role="img" aria-labelledby="t d">`);
  o.push(`<title id="t">Database diagram for the Campbell wedding website</title><desc id="d">Parties have guests and a history of saves. Photos and the email log point at parties by id without a foreign key. Four older RSVP tables are kept but unused.</desc>`);
  o.push(`<defs>
<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${c.dot}"/></pattern>
<filter id="sh" x="-10%" y="-10%" width="125%" height="130%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#5a2a35" flood-opacity="${c.shadow}"/></filter>
${["rsvp", "site", "unused"].map(k => `<linearGradient id="g-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[k][0]}"/><stop offset="1" stop-color="${c[k][1]}"/></linearGradient>`).join("")}
</defs>`);
  o.push(`<style>
text{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
.mono{font-family:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,monospace}
.serif{font-family:"Cormorant Garamond",Georgia,"Times New Roman",serif}
</style>`);
  o.push(`<rect width="${W}" height="${HT}" fill="${c.bg}"/><rect width="${W}" height="${HT}" fill="url(#dots)"/>`);
  // title
  o.push(`<text class="serif" x="${W / 2}" y="48" text-anchor="middle" font-size="34" font-weight="600" letter-spacing="1" fill="${c.title}">Campbell wedding website</text>`);
  o.push(`<text x="${W / 2}" y="74" text-anchor="middle" font-size="12.5" letter-spacing="3.2" fill="${c.sub}">DATABASE DIAGRAM  ·  CLOUDFLARE D1</text>`);
  o.push(`<path d="M${W / 2 - 60} 88h50m20 0h50" stroke="${c.line}" stroke-width="1.5" opacity=".6"/><path d="M${W / 2} 83l5 5-5 5-5-5z" fill="${c.line}" opacity=".8"/>`);
  // unused zone
  o.push(`<rect x="12" y="915" width="${W - 24}" height="${HT - 915 - 14}" rx="18" fill="${c.zone}" stroke="${c.zoneLine}" stroke-width="1.5" stroke-dasharray="7 6"/>`);
  o.push(`<text x="34" y="949" font-size="13" font-weight="700" letter-spacing="2.4" fill="${c.mute}">KEPT BUT UNUSED</text>`);
  o.push(`<text x="34" y="969" font-size="12.5" fill="${c.mute}">Older RSVP tables. Nothing reads them, and nothing was deleted (migration 0004). Dropping them is a separate change.</text>`);

  // relations (under cards)
  const L = [];
  const g = T.guests, p = T.parties, h = T.party_history, e = T.email_log, ph = T.photos;
  const crow = (x, y, dir) => `<path d="M${x} ${y - 9}L${x + dir * 14} ${y}L${x} ${y + 9}M${x + dir * 14} ${y - 9}v18" fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`;
  const one = (x, y, dir) => `<path d="M${x + dir * 6} ${y - 9}v18M${x + dir * 12} ${y - 9}v18" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`;
  const label = (x, y, s, col, anchor = "middle") => `<text x="${x}" y="${y}" font-size="11.5" font-style="italic" text-anchor="${anchor}" fill="${col}" stroke="${c.bg}" stroke-width="5" paint-order="stroke">${esc(s)}</text>`;
  // guests -> parties
  { const y1 = rowY(g, "party_id"), y2 = rowY(p, "id"), x1 = g.x + g.w, x2 = p.x;
    L.push(`<path d="M${x1} ${y1}C${x1 + 70} ${y1} ${x2 - 70} ${y2} ${x2} ${y2}" fill="none" stroke="${c.line}" stroke-width="2.2"/>`, crow(x1 + 1, y1, 1), one(x2 - 1, y2, -1), label((x1 + x2) / 2, (y1 + y2) / 2 - 12, "many guests", c.line), label((x1 + x2) / 2, (y1 + y2) / 2 + 4, "per party", c.line)); }
  // party_history -> parties
  { const y1 = rowY(h, "party_id"), y2 = rowY(p, "id"), x1 = h.x, x2 = p.x + p.w;
    L.push(`<path d="M${x1} ${y1}C${x1 - 60} ${y1} ${x2 + 60} ${y2} ${x2} ${y2}" fill="none" stroke="${c.line}" stroke-width="2.2"/>`, crow(x1 - 1, y1, -1), one(x2 + 1, y2, 1), label((x1 + x2) / 2, (y1 + y2) / 2 - 4, "every save", c.line)); }
  // email_log -> parties (soft)
  { const x = e.x + e.w / 2 - 40, y1 = e.y, y2 = p.y + H(p);
    L.push(`<path d="M${x} ${y1}V${y2}" fill="none" stroke="${c.soft}" stroke-width="2" stroke-dasharray="6 5"/>`, `<circle cx="${x}" cy="${y1 - 4}" r="4" fill="${c.soft}"/>`, `<circle cx="${x}" cy="${y2 + 4}" r="4" fill="none" stroke="${c.soft}" stroke-width="2"/>`, label(x + 8, (y1 + y2) / 2 + 4, "party_id, no foreign key", c.soft, "start")); }
  // photos -> parties (soft)
  { const x1 = ph.x + 50, y1 = ph.y, x2 = p.x + p.w - 50, y2 = p.y + H(p);
    L.push(`<path d="M${x1} ${y1}V${y1 - 26}Q${x1} ${y1 - 40} ${x1 - 14} ${y1 - 40}H${x2 + 14}Q${x2} ${y1 - 40} ${x2} ${y1 - 54}V${y2}" fill="none" stroke="${c.soft}" stroke-width="2" stroke-dasharray="6 5"/>`, `<circle cx="${x1}" cy="${y1 - 4}" r="4" fill="${c.soft}"/>`, `<circle cx="${x2}" cy="${y2 + 4}" r="4" fill="none" stroke="${c.soft}" stroke-width="2"/>`, label((x1 + x2) / 2 + 20, y1 - 46, "slot  party:‹id›, no foreign key", c.soft)); }
  o.push(...L);

  // cards
  for (const [name, t] of Object.entries(T)) {
    const hh = H(t), k = t.kind;
    const dash = k === "unused" ? ` stroke-dasharray="6 4"` : "";
    const op = k === "unused" ? ` opacity=".78"` : "";
    o.push(`<g${op}><rect x="${t.x}" y="${t.y}" width="${t.w}" height="${hh}" rx="14" fill="${c.card}" stroke="${k === "unused" ? c.unused[0] : c.cardLine}" stroke-width="1.5"${dash} filter="url(#sh)"/>`);
    o.push(`<clipPath id="c-${name}"><rect x="${t.x}" y="${t.y}" width="${t.w}" height="${hh}" rx="14"/></clipPath>`);
    o.push(`<g clip-path="url(#c-${name})"><rect x="${t.x}" y="${t.y}" width="${t.w}" height="${HH}" fill="url(#g-${k})"/></g>`);
    o.push(`<text class="mono" x="${t.x + 16}" y="${t.y + 20}" font-size="15.5" font-weight="700" fill="#fff">${name}</text>`);
    o.push(`<text x="${t.x + 16}" y="${t.y + 36}" font-size="11" fill="#fff" opacity=".85">${esc(t.note)}</text>`);
    t.cols.forEach(([n, ty, b], i) => {
      const y = t.y + HH + i * RH;
      if (i % 2) o.push(`<rect x="${t.x + 1}" y="${y}" width="${t.w - 2}" height="${RH}" fill="${c.text}" opacity=".035"/>`);
      const cy = y + 17;
      if (b) { const col = b === "fk" ? c.soft : c.badgeText; o.push(`<rect x="${t.x + 12}" y="${y + 5.5}" width="25" height="14" rx="7" fill="${c.badge}"/><text x="${t.x + 24.5}" y="${y + 16}" font-size="8.5" font-weight="800" text-anchor="middle" fill="${col}">${b.toUpperCase()}</text>`); }
      o.push(`<text class="mono" x="${t.x + 46}" y="${cy}" font-size="13" fill="${c.text}" font-weight="${b === "pk" ? 700 : 500}">${n}</text>`);
      o.push(`<text class="mono" x="${t.x + t.w - 14}" y="${cy}" font-size="11" text-anchor="end" fill="${c.mute}">${ty}</text>`);
    });
    o.push(`</g>`);
  }
  // legend
  const ly = 1112 + 20;
  void ly;
  o.push(`<g transform="translate(34 ${HT - 38})" font-size="11.5" fill="${c.mute}">
<rect width="12" height="12" rx="3" fill="url(#g-rsvp)"/><text x="19" y="10.5">RSVP and guest list</text>
<rect x="150" width="12" height="12" rx="3" fill="url(#g-site)"/><text x="169" y="10.5">Website support</text>
<path d="M300 6h28" stroke="${c.line}" stroke-width="2.2"/><text x="336" y="10.5">foreign key</text>
<path d="M420 6h28" stroke="${c.soft}" stroke-width="2" stroke-dasharray="6 5"/><text x="456" y="10.5">points at an id, not enforced</text>
</g>`);
  o.push(`</svg>`);
  return o.join("\n");
}
for (const th of ["light", "dark"]) writeFileSync(join(out, th === "light" ? "schema.svg" : "schema-dark.svg"), render(th));
console.log("wrote schema.svg and schema-dark.svg");
