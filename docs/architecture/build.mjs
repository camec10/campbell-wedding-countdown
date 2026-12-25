// Draws the two architecture diagrams for the README: node docs/architecture/build.mjs
// Writes runtime.svg and pipeline.svg (light) and runtime-dark.svg and pipeline-dark.svg (dark) into this folder.
// Plain SVG, no dependencies, same warm look as the database diagram (docs/erd/build.mjs).
// The icons are simple pictograms drawn here, not company logos, so there is no brand licence to follow.
// It draws only names of services and kinds of protection: no addresses, ids, secrets or limits.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = process.env.ARCH_OUT || dirname(fileURLToPath(import.meta.url));
const W = 640;

// ---- icons: 24 x 24 pictograms, stroked in the tile's white ----
const ICONS = {
  phone: `<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>`,
  people: `<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.3"/><path d="M17 14c2.4 0 4 1.8 4 4.5"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>`,
  shield: `<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>`,
  key: `<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v3M21 12v2"/>`,
  bolt: `<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>`,
  database: `<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>`,
  bucket: `<ellipse cx="12" cy="6" rx="8" ry="2.6"/><path d="M4 6l2 14c.2 1 2.6 1.8 6 1.8s5.8-.8 6-1.8l2-14"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-5 4 4 3-3 4 4"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>`,
  lock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>`,
  spark: `<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>`,
  repo: `<path d="M6 3h12v15H8a2 2 0 00-2 2z"/><path d="M6 20a2 2 0 002 2h10v-4"/>`,
  merge: `<circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="12" r="2.2"/><path d="M6 8.2v7.6M8 6c6 0 8 2 8 4"/>`,
  checks: `<path d="M4 7l2 2 3-3.5M4 15l2 2 3-3.5"/><path d="M12 8h8M12 16h8"/>`,
  gear: `<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>`,
  box: `<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>`,
  eye: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
  cloud: `<path d="M7 18a4.5 4.5 0 01-.6-9A6 6 0 0118 10a4 4 0 010 8z"/>`,
};

const themes = {
  light: { bg: "#fffaf6", dot: "#ecd9d3", card: "#ffffff", cardLine: "#e6d3cf", text: "#3a2a30", mute: "#8a7378", title: "#4a2c33", sub: "#8a6a72",
    cf: ["#c0707c", "#e3a3aa"], gh: ["#6f5686", "#a48bb8"], ai: ["#a98530", "#d4b565"], ext: ["#7d7478", "#aaa1a5"],
    line: "#b76e79", zone: "#f8eeea", zoneLine: "#e6cfc9", zoneText: "#9a8287", lock: "#a98530", lockBg: "#fbf2da", shadow: "0.10", shadowColor: "#5a2a35" },
  dark: { bg: "#1b1418", dot: "#2f2328", card: "#2a2026", cardLine: "#43333b", text: "#f3e6e8", mute: "#b3a0a6", title: "#f6dfe2", sub: "#b99aa2",
    cf: ["#b4616e", "#7e3f4b"], gh: ["#7a62a0", "#53406f"], ai: ["#9c7a2b", "#6b5420"], ext: ["#6a6064", "#4c4448"],
    line: "#e08a97", zone: "#221a1f", zoneLine: "#3a2c33", zoneText: "#9c8890", lock: "#e5c36a", lockBg: "#3a3020", shadow: "0.45", shadowColor: "#000000" },
};

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function makeDiagram({ title, subtitle, desc, height, items }, th) {
  const c = themes[th];
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" role="img" aria-labelledby="t d">`);
  o.push(`<title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>`);
  o.push(`<defs>
<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${c.dot}"/></pattern>
<filter id="sh" x="-10%" y="-10%" width="125%" height="135%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="${c.shadowColor}" flood-opacity="${c.shadow}"/></filter>
${["cf", "gh", "ai", "ext"].map(k => `<linearGradient id="g-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[k][0]}"/><stop offset="1" stop-color="${c[k][1]}"/></linearGradient>`).join("")}
<marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l8 4-8 4z" fill="${c.line}"/></marker>
</defs>
<style>
text{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}
.serif{font-family:"Cormorant Garamond",Georgia,"Times New Roman",serif}
</style>
<rect width="${W}" height="${height}" fill="${c.bg}"/><rect width="${W}" height="${height}" fill="url(#dots)"/>`);
  o.push(`<text class="serif" x="${W / 2}" y="48" text-anchor="middle" font-size="34" font-weight="600" letter-spacing="1" fill="${c.title}">${esc(title)}</text>`);
  o.push(`<text x="${W / 2}" y="74" text-anchor="middle" font-size="12.5" letter-spacing="3.2" fill="${c.sub}">${esc(subtitle)}</text>`);
  o.push(`<path d="M${W / 2 - 60} 88h50m20 0h50" stroke="${c.line}" stroke-width="1.5" opacity=".6"/><path d="M${W / 2} 83l5 5-5 5-5-5z" fill="${c.line}" opacity=".8"/>`);

  const icon = (name, x, y, s, color) => `<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`;
  const label = (x, y, s, anchor = "middle") => `<text x="${x}" y="${y}" font-size="12" font-style="italic" text-anchor="${anchor}" fill="${c.mute}" stroke="${c.bg}" stroke-width="5" paint-order="stroke">${esc(s)}</text>`;

  for (const it of items) {
    if (it.t === "zone") {
      o.push(`<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="${it.r ?? 18}" fill="${it.nested ? "none" : c.zone}" stroke="${c.zoneLine}" stroke-width="1.5" stroke-dasharray="${it.nested ? "3 5" : "7 6"}"/>`);
      o.push(`<text x="${it.x + 18 + (it.dx ?? 0)}" y="${it.y + 25}" font-size="12.5" font-weight="700" letter-spacing="2.2" fill="${c.zoneText}" stroke="${it.nested ? c.zone : c.zone}" stroke-width="6" paint-order="stroke">${esc(it.label)}</text>`);
    } else if (it.t === "arrow") {
      o.push(`<path d="${it.d}" fill="none" stroke="${c.line}" stroke-width="2" ${it.dash ? `stroke-dasharray="6 5"` : ""} ${it.both ? `marker-start="url(#ah)"` : ""} marker-end="url(#ah)"/>`);
      if (it.label) o.push(label(it.lx, it.ly, it.label, it.anchor));
    } else if (it.t === "card") {
      const { x, y, w, h, k } = it;
      o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${c.card}" stroke="${c.cardLine}" stroke-width="1.5" filter="url(#sh)"/>`);
      o.push(`<rect x="${x + 12}" y="${y + 14}" width="40" height="40" rx="11" fill="url(#g-${k})"/>`);
      o.push(icon(it.icon, x + 20, y + 22, 24, "#fff"));
      o.push(`<text x="${x + 62}" y="${y + 30}" font-size="15.5" font-weight="700" fill="${c.text}">${esc(it.name)}</text>`);
      it.sub.forEach((line, i) => o.push(`<text x="${x + 62}" y="${y + 48 + i * 16}" font-size="12" fill="${c.mute}">${esc(line)}</text>`));
      if (it.lock) o.push(`<circle cx="${x + w - 6}" cy="${y + 6}" r="13" fill="${c.lockBg}" stroke="${c.lock}" stroke-width="1.5"/>${icon("lock", x + w - 13, y - 1, 14, c.lock)}`);
    } else if (it.t === "chips") {
      // small labelled pills inside a card
      let cx = it.x;
      for (const [text, ic] of it.chips) {
        const cw = 40 + text.length * 7.2;
        o.push(`<rect x="${cx}" y="${it.y}" width="${cw}" height="30" rx="15" fill="${c.bg}" stroke="${c.cardLine}" stroke-width="1.2"/>`);
        o.push(icon(ic, cx + 8, it.y + 7, 16, c.line));
        o.push(`<text x="${cx + 30}" y="${it.y + 20}" font-size="12.5" font-weight="600" fill="${c.text}">${esc(text)}</text>`);
        cx += cw + 8;
      }
    } else if (it.t === "text") {
      o.push(`<text x="${it.x}" y="${it.y}" font-size="${it.size ?? 12.5}" ${it.anchor ? `text-anchor="${it.anchor}"` : ""} fill="${c.mute}">${esc(it.s)}</text>`);
    } else if (it.t === "legend") {
      o.push(`<g transform="translate(${it.x} ${it.y})" font-size="12" fill="${c.mute}">`);
      o.push(`<circle cx="9" cy="7" r="11" fill="${c.lockBg}" stroke="${c.lock}" stroke-width="1.5"/>${icon("lock", 2, 0, 14, c.lock)}<text x="28" y="11.5">a protection</text>`);
      [["cf", "Cloudflare"], ["gh", "GitHub"], ["ai", "Claude"], ["ext", "other service"]].forEach(([k, s], i) => {
        const lx = 130 + i * 112;
        o.push(`<rect x="${lx}" y="-3" width="20" height="20" rx="6" fill="url(#g-${k})"/><text x="${lx + 27}" y="11.5">${s}</text>`);
      });
      o.push(`</g>`);
    }
  }
  o.push(`</svg>`);
  return o.join("\n");
}

const card = (x, y, w, k, ic, name, sub, lock = false, h = 70) => ({ t: "card", x, y, w, h, k, icon: ic, name, sub, lock });
const arrow = (d, label, lx, ly, extra = {}) => ({ t: "arrow", d, label, lx, ly, ...extra });

const COL = [24, 226, 428], CW = 188;
// ---- diagram 1: the running site ----
const runtime = {
  title: "How the site runs",
  subtitle: "WHO TALKS TO WHAT",
  desc: "Guests, the couple and Google reach one Cloudflare Worker through the domain and Cloudflare's edge protection. Admin visitors sign in with Cloudflare Access first. The Worker holds the passcode gate, the RSVP, the admin and the static pages, and uses D1, R2 and Images, and sends RSVP emails through Resend.",
  height: 840,
  items: [
    card(COL[0], 110, CW, "ext", "phone", "Guests", ["phone or laptop,", "with the passcode"]),
    card(COL[1], 110, CW, "ext", "search", "Google Search", ["lists only the", "passcode page"]),
    card(COL[2], 110, CW, "ext", "people", "The couple", ["Cameron and Jenna,", "site admin"]),
    { t: "zone", x: 12, y: 215, w: 616, h: 440, label: "CLOUDFLARE", dx: 150 },
    card(COL[0], 262, CW, "cf", "globe", "Domain", ["Registrar and DNS,", "HTTPS only"], true),
    card(COL[1], 262, CW, "cf", "shield", "Edge protection", ["bot blocking,", "crawler rules"], true),
    card(COL[2], 262, CW, "cf", "key", "Access", ["admin sign-in,", "two people only"], true),
    card(24, 372, 592, "cf", "bolt", "Worker", ["one Worker answers every address"], true, 150),
    { t: "chips", x: 86, y: 434, chips: [["Passcode gate", "lock"], ["Static pages", "globe"], ["RSVP", "checks"]] },
    { t: "chips", x: 86, y: 472, chips: [["Admin", "gear"], ["Photos", "image"], ["Emails", "mail"]] },
    card(24, 560, 170, "cf", "database", "D1", ["parties, answers,", "settings"]),
    card(235, 560, 170, "cf", "bucket", "R2", ["private photos"], true),
    card(446, 560, 170, "cf", "image", "Images", ["small crest icon"]),
    card(118, 700, CW, "ext", "mail", "Resend", ["RSVP confirmations", "and notices"]),
    { t: "legend", x: 24, y: 805 },
    arrow("M118 180V262", "passcode", 118, 226),
    arrow("M320 180V262", "crawls /", 320, 226, { dash: true }),
    arrow("M522 180V262", "sign-in", 522, 226),
    arrow("M118 332V372"), arrow("M320 332V372"), arrow("M522 332V372"),
    arrow("M109 522V560"), arrow("M320 522V560"), arrow("M531 522V560"),
    arrow("M214 522V700", "RSVP emails", 224, 686, { anchor: "start" }),
  ],
};

// ---- diagram 2: build, check and deploy ----
const pipeline = {
  title: "How a change goes live",
  subtitle: "BUILD, CHECK, DEPLOY, PROTECT",
  desc: "Claude builds a change on a branch and opens a draft pull request on GitHub. GitHub Actions run the spec checks, a separate Claude validator and code scanning. A protected main branch needs them green; Cameron merges. A deploy workflow then updates the Cloudflare Worker, D1 and R2, and widgets are republished by hand.",
  height: 850,
  items: [
    card(24, 110, 280, "ai", "spark", "Claude builder", ["writes the change on a", "branch, opens a draft PR"]),
    card(336, 110, 280, "ext", "people", "Cameron", ["reviews and merges", "(the only way into main)"], true),
    { t: "zone", x: 12, y: 215, w: 616, h: 365, label: "GITHUB (PUBLIC REPOSITORY)", dx: 330 },
    card(COL[0], 262, CW, "gh", "merge", "Pull request", ["draft until the", "author signs off"]),
    card(COL[1], 262, CW, "gh", "repo", "main", ["ruleset: PR and", "checks required"], true),
    card(COL[2], 262, CW, "gh", "box", "Dependabot", ["weekly update PRs", "for actions and npm"], true),
    { t: "zone", x: 18, y: 358, w: 604, h: 112, label: "GITHUB ACTIONS", dx: 380, nested: true, r: 14 },
    card(COL[0], 388, CW, "gh", "checks", "Spec checks", ["tests, separation,", "private-data guard"], true),
    card(COL[1], 388, CW, "ai", "eye", "Validator", ["fresh Claude agent,", "sees spec and files"], true),
    card(COL[2], 388, CW, "gh", "search", "Code scanning", ["CodeQL and", "dependency audit"], true),
    card(COL[0], 496, CW, "gh", "lock", "Secret scanning", ["push protection", "on every push"], true),
    card(COL[1], 496, CW, "gh", "gear", "Deploy workflow", ["after merge, on", "main only"]),
    card(COL[2], 496, CW, "gh", "clock", "Bots", ["change log and", "database diagram"]),
    { t: "zone", x: 12, y: 620, w: 616, h: 175, label: "LIVE" },
    card(24, 665, 290, "cf", "bolt", "Cloudflare", ["Worker, D1 migrations,", "R2 bucket"]),
    card(336, 665, 280, "ai", "phone", "Claude widgets", ["published by hand", "from main, after a merge"]),
    { t: "text", x: 24, y: 772, s: "Keys live only in GitHub and Cloudflare secret stores." , size: 12 },
    { t: "legend", x: 24, y: 820 },
    arrow("M118 180V262", "draft PR", 128, 205, { anchor: "start" }),
    arrow("M476 180V222H320V262", "merge", 470, 214, { anchor: "end" }),
    arrow("M212 297H226"),
    arrow("M118 332V388"),
    arrow("M320 332V388", "must pass", 330, 368, { anchor: "start" }),
    arrow("M320 458V496"),
    arrow("M270 566V665", "deploy", 280, 612, { anchor: "start" }),
  ],
};

for (const [name, d] of [["runtime", runtime], ["pipeline", pipeline]])
  for (const th of ["light", "dark"]) writeFileSync(join(OUT, th === "light" ? `${name}.svg` : `${name}-dark.svg`), makeDiagram(d, th));
console.log("wrote runtime and pipeline diagrams (light and dark)");
