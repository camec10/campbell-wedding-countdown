// Draws the database diagram for the README: node scripts/database-diagram.mjs
// Writes docs/erd/schema.svg (light) and docs/erd/schema-dark.svg (dark). Plain SVG, no dependencies.
// The tables, columns, types, keys and foreign keys are READ from site/worker/migrations/*.sql, so the picture
// follows the database. Only the look lives here: LAYOUT (where a table sits, its caption, its colour group).
// A table that is not in LAYOUT still appears, in a "New tables" row, so a new migration never breaks the build.
// Structure only: no guest data is read or drawn.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = process.env.ERD_MIGRATIONS || join(here, "..", "site", "worker", "migrations");
const OUT = process.env.ERD_OUT || join(here, "..", "docs", "erd");
const RH = 25, HH = 44; // row and header height

// ---- read the schema from the migrations ----
// Returns { tableName: [[column, TYPE, badge, referencedTable], ...] } in column order, after every migration ran.
export function readSchema(dir = MIGRATIONS) {
  const tables = {};
  const files = readdirSync(dir).filter(f => /^\d+.*\.sql$/.test(f)).sort();
  const addCol = (t, line) => {
    const m = line.trim().match(/^(\w+)\s+(INTEGER|TEXT|REAL|BLOB|NUMERIC)\b(.*)$/i);
    if (!m || /^(PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)$/i.test(m[1])) return;
    const rest = m[3], ref = rest.match(/REFERENCES\s+(\w+)/i);
    const badge = /PRIMARY\s+KEY/i.test(rest) ? "pk" : ref ? "fk" : /\bUNIQUE\b/i.test(rest) ? "uq" : "";
    tables[t].push([m[1], m[2].toUpperCase(), badge, ref ? ref[1] : ""]);
  };
  for (const f of files) {
    const sql = readFileSync(join(dir, f), "utf8").split("\n").map(l => l.replace(/--.*$/, "")).join("\n");
    for (const m of sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\(([\s\S]*?)\n\)\s*;/gi)) {
      tables[m[1]] = [];
      for (const line of m[2].split("\n")) addCol(m[1], line.replace(/,\s*$/, ""));
    }
    for (const m of sql.matchAll(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+([^;]+);/gi)) if (tables[m[1]]) addCol(m[1], m[2]);
    for (const m of sql.matchAll(/DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(\w+)\s*;/gi)) delete tables[m[1]];
  }
  return tables;
}

// ---- the look: where each table sits and what it is called ----
// kind: rsvp (rose) | site (plum) | unused (grey, dashed box). Unlisted tables go to the "New tables" row as plum.
const LAYOUT = {
  guests: { x: 30, y: 120, w: 250, kind: "rsvp", note: "one row per person on the invitation" },
  parties: { x: 405, y: 100, w: 270, kind: "rsvp", note: "one row per invitation" },
  party_history: { x: 800, y: 120, w: 250, kind: "rsvp", note: "every save is kept" },
  settings: { x: 30, y: "r2", w: 250, kind: "site", note: "deadline, passcode hash" },
  lookup_attempts: { x: 30, y: "r2b", w: 250, kind: "site", note: "name-lookup rate limit" },
  unlock_attempts: { x: 30, y: "r2c", w: 250, kind: "site", note: "passcode rate limit" },
  email_log: { x: 405, y: "r2", w: 270, kind: "site", note: "no address or guest text" },
  photos: { x: 800, y: "r2", w: 250, kind: "site", note: "pictures live in R2" },
  guest_answers: { x: 30, kind: "unused", w: 240, note: "was guests" },
  guest_spellings: { x: 290, kind: "unused", w: 240, note: "was guests" },
  responses: { x: 550, kind: "unused", w: 240, note: "was parties" },
  response_history: { x: 810, kind: "unused", w: 240, note: "was parties" },
};
// Links that are a convention, not a database foreign key: [table, column, target table, label]
const SOFT = [["email_log", "party_id", "parties"], ["photos", "slot", "parties"]];

const schema = readSchema();
const T = {};
for (const [name, cols] of Object.entries(schema)) T[name] = { ...(LAYOUT[name] || { kind: "site", w: 250, note: "new table", fresh: true }), cols };
const H = t => HH + t.cols.length * RH + 10;
const rowY = (t, c) => t.y + HH + t.cols.findIndex(x => x[0] === c) * RH + RH / 2;
// Vertical layout: top row as listed, second row under the tallest of the first, then new tables, then the unused box.
const bottom = ts => Math.max(0, ...ts.map(t => t.y + H(t)));
const top = Object.values(T).filter(t => typeof t.y === "number");
const r2 = bottom(top) + 52;
const later = Object.values(T).filter(t => t.y === "r2" || t.y === "r2b" || t.y === "r2c");
for (const t of later) if (t.y === "r2") t.y = r2;
const stack = Object.values(T).filter(t => t.y === "r2b" || t.y === "r2c");
let sy = Object.values(T).find(t => t.y === r2 && t.x === 30);
let yy = sy ? sy.y + H(sy) + 20 : r2;
for (const t of stack.sort((a, b) => (a.y > b.y ? 1 : -1))) { t.y = yy; yy += H(t) + 20; }
let fy = Math.max(bottom(Object.values(T).filter(t => typeof t.y === "number")), 0) + 30;
const fresh = Object.values(T).filter(t => t.fresh);
for (let i = 0; i < fresh.length; i += 3) { const row = fresh.slice(i, i + 3); row.forEach((t, j) => { t.x = [30, 405, 800][j]; t.w = 250; t.y = fy; }); fy += Math.max(...row.map(H)) + 30; }
const mainBottom = bottom(Object.values(T).filter(t => typeof t.y === "number"));
const ZONE = mainBottom + 20;
const unused = Object.values(T).filter(t => t.kind === "unused");
for (const t of unused) t.y = ZONE + 85;
const W = 1080, HT = unused.length ? ZONE + 85 + Math.max(...unused.map(H)) + 76 : mainBottom + 80;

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
  if (unused.length) {
  o.push(`<rect x="12" y="${ZONE}" width="${W - 24}" height="${HT - ZONE - 14}" rx="18" fill="${c.zone}" stroke="${c.zoneLine}" stroke-width="1.5" stroke-dasharray="7 6"/>`);
  o.push(`<text x="34" y="${ZONE + 34}" font-size="13" font-weight="700" letter-spacing="2.4" fill="${c.mute}">KEPT BUT UNUSED</text>`);
  o.push(`<text x="34" y="${ZONE + 54}" font-size="12.5" fill="${c.mute}">Older RSVP tables. Nothing reads them, and nothing was deleted (migration 0004). Dropping them is a separate change.</text>`);
  }

  // relations (under cards)
  const L = [];
    const crow = (x, y, dir) => `<path d="M${x} ${y - 9}L${x + dir * 14} ${y}L${x} ${y + 9}M${x + dir * 14} ${y - 9}v18" fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`;
  const one = (x, y, dir) => `<path d="M${x + dir * 6} ${y - 9}v18M${x + dir * 12} ${y - 9}v18" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`;
  const label = (x, y, s, col, anchor = "middle") => `<text x="${x}" y="${y}" font-size="11.5" font-style="italic" text-anchor="${anchor}" fill="${col}" stroke="${c.bg}" stroke-width="5" paint-order="stroke">${esc(s)}</text>`;
  // every foreign key in the migrations becomes a solid link from the child column to the parent's id
  const links = [];
  for (const [name, t] of Object.entries(T)) if (t.kind !== "unused") for (const [col, , badge, ref] of t.cols) if (badge === "fk" && T[ref]) links.push([T[name], col, T[ref]]);
  for (const [child, col, parent] of links) {
    const y1 = rowY(child, col), y2 = rowY(parent, "id");
    const right = child.x + child.w <= parent.x;           // child sits left of the parent
    const x1 = right ? child.x + child.w : child.x, x2 = right ? parent.x : parent.x + parent.w, d = right ? 1 : -1;
    L.push(`<path d="M${x1} ${y1}C${x1 + 70 * d} ${y1} ${x2 - 70 * d} ${y2} ${x2} ${y2}" fill="none" stroke="${c.line}" stroke-width="2.2"/>`, crow(x1 + d, y1, d), one(x2 - d, y2, -d),
      label((x1 + x2) / 2, (y1 + y2) / 2 - 4, `${Object.keys(T).find(k => T[k] === child)}.${col}`, c.line));
  }
  // conventions that are not database foreign keys: dashed
  SOFT.forEach(([tn, col, pn], i) => {
    const t = T[tn], p2 = T[pn]; if (!t || !p2) return;
    const below = t.y > p2.y;
    if (tn === "photos") {
      const x1 = t.x + 50, y1 = t.y, x2 = p2.x + p2.w - 50, y2 = p2.y + H(p2);
      L.push(`<path d="M${x1} ${y1}V${y1 - 26}Q${x1} ${y1 - 40} ${x1 - 14} ${y1 - 40}H${x2 + 14}Q${x2} ${y1 - 40} ${x2} ${y1 - 54}V${y2}" fill="none" stroke="${c.soft}" stroke-width="2" stroke-dasharray="6 5"/>`, `<circle cx="${x1}" cy="${y1 - 4}" r="4" fill="${c.soft}"/>`, `<circle cx="${x2}" cy="${y2 + 4}" r="4" fill="none" stroke="${c.soft}" stroke-width="2"/>`, label((x1 + x2) / 2 + 20, y1 - 46, "slot  party:‹id›, no foreign key", c.soft));
    } else if (below) {
      const x = t.x + t.w / 2 - 40, y1 = t.y, y2 = p2.y + H(p2);
      L.push(`<path d="M${x} ${y1}V${y2}" fill="none" stroke="${c.soft}" stroke-width="2" stroke-dasharray="6 5"/>`, `<circle cx="${x}" cy="${y1 - 4}" r="4" fill="${c.soft}"/>`, `<circle cx="${x}" cy="${y2 + 4}" r="4" fill="none" stroke="${c.soft}" stroke-width="2"/>`, label(x + 8, (y1 + y2) / 2 + 4, `${col}, no foreign key`, c.soft, "start"));
    }
  });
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
if (process.argv[1] === fileURLToPath(import.meta.url))
for (const th of ["light", "dark"]) writeFileSync(join(OUT, th === "light" ? "schema.svg" : "schema-dark.svg"), render(th));
console.log("wrote schema.svg and schema-dark.svg");
