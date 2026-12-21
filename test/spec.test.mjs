// Automated checks for docs/capability-spec.md. Each test is named after the spec ID it covers.
// Not covered here (need the live artifacts or the widget skill's own checker): INV-2's artifact slugs, INV-7, LK-3 in full.
import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { loadWidget, render, texts, textNodes, icons, fontOf, noonOn, walk, widgetSource, widgetJson, FAMILIES, ZONE } from "./runtime.mjs";

const w = loadWidget();
const at = (y, m, d) => noonOn(y, m, d);
const DEC20 = at(2026, 12, 20);
const ALL = [...FAMILIES, "circular", "rectangular", "inline"];
const MILESTONE_FAMILIES = ["large", "extraLarge", "extraWide"];
const has = (list, s) => assert.ok(list.includes(s), `expected "${s}" in ${JSON.stringify(list)}`);
const lacks = (list, s) => assert.ok(!list.includes(s), `did not expect "${s}" in ${JSON.stringify(list)}`);
const COLORS = { ground: ["#FBF6F1", "#1E1A1B"], ink: ["#2A2426", "#F4EEEA"], rose: ["#B4566A", "#E59AAA"] };

/** The milestone rows of a family: [{ name, date, icon }] in display order. */
function milestoneRows(family, now) {
  const rows = [];
  for (const n of walk(render(w, family, now))) {
    if (n.type !== "HStack" || n.props.height !== 32) continue;
    const [icon, name, date] = n.children;
    rows.push({ name: name.value, date: date.value, icon, nameWeight: name.props.weight, nameColor: name.props.color });
  }
  return rows;
}

// ---------- Fixed facts and invariants ----------
test("INV-1 wedding date is Wednesday, July 14, 2027 everywhere", () => {
  assert.match(widgetSource, /const WEDDING = \[2027, 7, 14\]/);
  for (const f of ALL) {
    const all = texts(render(w, f, DEC20)).join(" | ");
    for (const m of all.matchAll(/(Jul(?:y)?) (\d+), (\d{4})/g)) assert.deepEqual([m[2], m[3]], ["14", "2027"], `${f}: ${m[0]}`);
  }
  has(texts(render(w, "medium", DEC20)), "Wednesday");
});

// INV-2: only widgets on the spec's approved list may exist, each in its own folder under its listed name.
// The list is read from the spec's "| Widget | Files in the repository |" table, so it lives in one place.
const ALLOWED_WIDGETS = (() => {
  const spec = readFileSync(new URL("../docs/capability-spec.md", import.meta.url), "utf8").split("\n");
  const start = spec.findIndex(l => l.startsWith("| Widget | Files in the repository |"));
  const rows = {};
  for (const l of spec.slice(start + 2)) {
    if (!l.startsWith("|")) break;
    const [name, folder] = l.split("|").slice(1).map(c => c.trim());
    rows[folder.replace(/\/$/, "")] = name;
  }
  return rows;
})();
test("INV-2 only widgets on the approved list exist in the repo", async () => {
  const { readdirSync, existsSync } = await import("node:fs");
  assert.deepEqual(ALLOWED_WIDGETS["widgets/countdown"], "Wedding Countdown", "the approved list names Wedding Countdown in widgets/countdown/");
  const root = new URL("../", import.meta.url);
  const found = [];
  const scan = (dir, rel) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if ([".git", "node_modules"].includes(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) scan(new URL(`${e.name}/`, dir), r);
      else if (e.name === "widget.json" || e.name === "widget.js") found.push(r);
      else if (e.name.endsWith(".json") && e.name !== "package.json") {
        // Any widget manifest (it carries "skill" and "harness") counts, whatever its file name.
        let j = null;
        try { j = JSON.parse(readFileSync(new URL(e.name, dir), "utf8")); } catch {}
        if (j && typeof j === "object" && "skill" in j && "harness" in j) found.push(r);
      }
    }
  };
  scan(root, "");
  for (const f of found) {
    const folder = f.split("/").slice(0, -1).join("/");
    assert.ok(folder in ALLOWED_WIDGETS, `${f} is outside the approved widget folders (${Object.keys(ALLOWED_WIDGETS).join(", ")})`);
  }
  for (const [folder, name] of Object.entries(ALLOWED_WIDGETS)) {
    const json = new URL(`${folder}/widget.json`, root);
    if (folder !== "widgets/countdown" && !existsSync(new URL(`${folder}/`, root))) continue; // a listed widget not built yet
    assert.ok(existsSync(json), `${folder}/widget.json exists`);
    assert.ok(existsSync(new URL(`${folder}/widget.js`, root)), `${folder}/widget.js exists`);
    assert.equal(JSON.parse(readFileSync(json, "utf8")).name, name, `${folder}/widget.json is named ${name}`);
  }
});

test("INV-3 widget is named Wedding Countdown", () => assert.equal(widgetJson.name, "Wedding Countdown"));

const PHOTO_URL = "https://raw.githubusercontent.com/camec10/campbell-wedding-countdown/main/assets/florence.jpg";
test("INV-4 offline except one image host: no location, connector or settings", () => {
  assert.deepEqual(widgetJson.hosts, ["raw.githubusercontent.com"]);
  assert.equal(widgetJson.location, false);
  assert.equal(widgetJson.connector, null);
  assert.deepEqual(widgetJson.settings, []);
  assert.doesNotMatch(widgetSource, /\bfetch\s*\(/);
  assert.deepEqual([...widgetSource.matchAll(/https?:\/\/[^"'\s]+/g)].map(m => m[0]), [PHOTO_URL]);
});

test("PH-1 the couple's photo fills the arch top in medium and larger, not in small or Lock Screen", async () => {
  const { existsSync } = await import("node:fs");
  assert.ok(existsSync(new URL("../assets/florence.jpg", import.meta.url)), "assets/florence.jpg is in the repo");
  for (const f of ["medium", "large", "extraLarge", "extraWide"]) {
    const imgs = [...walk(render(w, f, DEC20))].filter(n => n.type === "Image");
    assert.equal(imgs.length, 1, f);
    assert.equal(imgs[0].value, PHOTO_URL);
    assert.equal(imgs[0].props.media, true);
    assert.equal(imgs[0].props.label, "Our photo in Florence");
    // The count and its unit sit on solid rose, never on the photo.
    const arch = [...walk(render(w, f, DEC20))].find(n => n.type === "ZStack" && n.children.some(c => c.type === "Path"));
    const panel = [...walk(arch)].find(n => n.type === "VStack" && n.props.background);
    assert.deepEqual([panel.props.background.light, panel.props.background.dark], COLORS.rose, f);
    assert.deepEqual(texts(panel), ["206", "days to go"], f);
  }
  for (const f of ["small", "circular", "rectangular", "inline"]) assert.equal([...walk(render(w, f, DEC20))].filter(n => n.type === "Image").length, 0, f);
});

test("INV-5 no saved state; same date gives the same picture", () => {
  assert.deepEqual({ ...w.initialState }, {});
  for (const f of ALL) assert.deepEqual(render(w, f, DEC20), render(w, f, DEC20));
});

test("INV-6 days are counted between calendar days in the phone's time zone", () => {
  const instant = new Date(Date.UTC(2026, 11, 20, 3)); // Dec 19 evening in New York, Dec 20 midday in Tokyo
  has(texts(render(w, "small", instant, "America/New_York")), "207");
  has(texts(render(w, "small", instant, "Asia/Tokyo")), "206");
  const lateNight = noonOn(2027, 7, 13); lateNight.setTime(lateNight.getTime() + 11.9 * 3600e3); // 23:54 local
  has(texts(render(w, "small", lateNight)), "1");
});

// ---------- Capabilities by size ----------
test("SM-1..SM-4 small: label, arch badge, count, date line", () => {
  const node = render(w, "small", DEC20), t = texts(node);
  assert.equal(t[0], "Wedding");
  assert.ok(icons(node).some(i => i.value === "heart" && i.props.style === "fill"), "filled heart badge");
  assert.ok([...walk(node)].some(n => n.type === "Path"), "arch shape");
  const count = textNodes(node).find(n => n.value === "206");
  assert.equal(count.props.weight, "bold");
  assert.equal(Math.max(...textNodes(node).map(fontOf)), fontOf(count), "count is the largest text");
  assert.equal(t[t.indexOf("206") + 1], "days to go");
  assert.equal(t.at(-1), "Jul 14, 2027");
});

test("MD-1..MD-3 medium: arch with count, date column, weeks breakdown", () => {
  const node = render(w, "medium", DEC20), t = texts(node);
  const arch = node.children[0];
  assert.equal(arch.type, "ZStack");
  assert.deepEqual(texts(arch), ["206", "days to go"]);
  assert.ok(textNodes(arch).every(n => n.props.color?.light === "#FFFFFF" && n.props.color?.dark === "#1E1A1B"), "white / plum-black on arch");
  assert.deepEqual(t.slice(2, 6), ["Our wedding", "July 14, 2027", "Wednesday", "29 weeks, 3 days"]);
});

test("LG-1, LG-2 large: hero and five milestones in order", () => {
  const t = texts(render(w, "large", DEC20));
  assert.deepEqual(t.slice(0, 6), ["206", "days to go", "Our wedding", "Wednesday", "July 14, 2027", "29 weeks, 3 days"]);
  assert.deepEqual(milestoneRows("large", DEC20).map(r => `${r.name} ${r.date}`),
    ["Six months out Jan 14", "100-day mark Apr 5", "One month out Jun 14", "One week out Jul 7", "Wedding day Jul 14"]);
  lacks(t, "July 2027");
});

test("XL-1, XL-2 extra large: large plus July 2027 calendar with the 14th circled", () => {
  const node = render(w, "extraLarge", DEC20), t = texts(node);
  assert.deepEqual(t.slice(0, 16), texts(render(w, "large", DEC20)));
  has(t, "July 2027");
  const circles = [...walk(node)].filter(n => n.type === "Circle");
  assert.equal(circles.length, 1);
  assert.equal(circles[0].props.fill.light, COLORS.rose[0]);
  const zs = [...walk(node)].find(n => n.type === "ZStack" && n.children.some(c => c.type === "Circle"));
  assert.deepEqual(texts(zs), ["14"]);
});

test("IP-1, IP-2 iPad extra large: two columns, seven milestones in date order", () => {
  const node = render(w, "extraWide", DEC20);
  assert.equal(node.type, "HStack");
  assert.equal(node.children.length, 2);
  const [left, right] = node.children.map(texts);
  has(left, "206"); has(left, "July 2027");
  assert.deepEqual(milestoneRows("extraWide", DEC20).map(r => `${r.name} ${r.date}`),
    ["200-day mark Dec 26", "Six months out Jan 14", "100-day mark Apr 5", "50-day mark May 25", "One month out Jun 14", "One week out Jul 7", "Wedding day Jul 14"]);
  assert.equal(right.length, 14);
});

test("LS-1..LS-3 Lock Screen", () => {
  const circ = render(w, "circular", DEC20);
  assert.ok(icons(circ).some(i => i.value === "heart" && i.props.style === "fill"));
  assert.deepEqual(texts(circ), ["206"]);
  assert.deepEqual(texts(render(w, "circular", at(2027, 7, 14))), ["Today"]);
  assert.deepEqual(texts(render(w, "rectangular", DEC20)), ["Wedding", "206 days to go", "Jul 14, 2027"]);
  assert.deepEqual(texts(render(w, "inline", DEC20)), ["206 days to the wedding"]);
});

test("MS-1..MS-3 next, passed and future milestones", () => {
  const now = at(2027, 4, 20); // after 100-day mark, before 50-day mark
  for (const f of MILESTONE_FAMILIES) {
    const rows = milestoneRows(f, now);
    const next = rows.find(r => r.icon.props.label === "Next");
    assert.equal(next.name, f === "extraWide" ? "50-day mark" : "One month out", f);
    assert.equal(next.icon.value, "heart"); assert.equal(next.icon.props.style, "fill");
    assert.equal(next.icon.props.color.light, COLORS.rose[0]); assert.equal(next.nameWeight, "semibold");
    for (const r of rows.filter(r => r.icon.props.label === "Passed")) { assert.equal(r.icon.value, "check"); assert.equal(r.nameColor.light, "#2A2426A8"); }
    for (const r of rows.filter(r => r.icon.props.label === "Ahead")) { assert.equal(r.icon.value, "heart"); assert.equal(r.icon.props.style, "regular"); assert.equal(r.icon.props.color.light, "#2A2426B3"); }
  }
});

// ---------- Time ----------
test("TM-1 Dec 20, 2026", () => {
  for (const f of FAMILIES) has(texts(render(w, f, DEC20)), "206");
  has(texts(render(w, "medium", DEC20)), "29 weeks, 3 days");
  assert.equal(milestoneRows("extraWide", DEC20).find(r => r.icon.props.label === "Next").name, "200-day mark");
  for (const f of ["large", "extraLarge"]) assert.equal(milestoneRows(f, DEC20).find(r => r.icon.props.label === "Next").name, "Six months out");
});

test("TM-2 Jul 7, 2027", () => {
  const d = at(2027, 7, 7), t = texts(render(w, "medium", d));
  has(t, "7"); has(t, "days to go"); has(t, "1 week");
  for (const f of MILESTONE_FAMILIES) assert.equal(milestoneRows(f, d).find(r => r.icon.props.label === "Next").name, "One week out");
});

test("TM-3 Jul 8, 2027", () => {
  for (const f of ["medium", "large"]) { const t = texts(render(w, f, at(2027, 7, 8))); has(t, "6"); assert.ok(!t.some(s => /^\d+ weeks?\b/.test(s)), f); }
});

test("TM-4 Jul 13, 2027", () => {
  for (const f of FAMILIES) { const t = texts(render(w, f, at(2027, 7, 13))); has(t, "1"); has(t, "day to go"); }
  assert.deepEqual(texts(render(w, "rectangular", at(2027, 7, 13)))[1], "1 day to go");
});

test("TM-5 Jul 14, 2027", () => {
  const d = at(2027, 7, 14);
  for (const f of FAMILIES) { const t = texts(render(w, f, d)); has(t, "Today"); has(t, "is the day"); }
  assert.deepEqual(texts(render(w, "inline", d)), ["Wedding day!"]);
  for (const f of MILESTONE_FAMILIES) assert.equal(milestoneRows(f, d).find(r => r.icon.props.label === "Next").name, "Wedding day");
});

test("TM-6 Jul 15, 2027", () => {
  const d = at(2027, 7, 15);
  for (const f of FAMILIES) { const t = texts(render(w, f, d)); has(t, "1"); has(t, "day married"); }
  assert.equal(texts(render(w, "small", d))[0], "Married");
  has(texts(render(w, "medium", d)), "Married on");
  assert.equal(texts(render(w, "rectangular", d))[0], "Married");
  for (const f of MILESTONE_FAMILIES) assert.ok(milestoneRows(f, d).every(r => r.icon.value === "check"), f);
});

test("TM-7 Jul 14, 2028 and long counts", () => {
  const d = at(2028, 7, 14);
  for (const f of FAMILIES) { const t = texts(render(w, f, d)); has(t, "366"); has(t, "days married"); }
  for (const [f, normal] of [["medium", 34], ["large", 34]]) {
    const count = s => textNodes(render(w, f, s)).find(n => n.props.accentable);
    assert.equal(fontOf(count(d)), normal, `${f} 3 digits`);
    assert.equal(fontOf(count(at(2027, 7, 14))), 28, `${f} Today`);
    assert.equal(fontOf(count(at(2030, 4, 9))), 28, `${f} 1000`);
    assert.equal(texts(render(w, f, at(2030, 4, 9)))[0], "1000");
  }
});

test("TM-8 timeline: 1 s after each of the next 3 local midnights; 12 h reload", () => {
  assert.equal(w.refreshMinutes, 720);
  const now = DEC20, entries = w.timeline({ now, timeZone: ZONE, family: "small" });
  assert.equal(entries.length, 3);
  entries.forEach((e, i) => {
    const local = new Date(e.at);
    assert.deepEqual([local.getDate(), local.getHours(), local.getMinutes(), local.getSeconds()], [21 + i, 0, 0, 1]);
  });
});

// ---------- Look and accessibility ----------
test("LK-1, LK-2 light and dark palettes", () => {
  assert.match(widgetSource, /GROUND = P\("#FBF6F1", "#1E1A1B"\)/);
  assert.match(widgetSource, /INK = P\("#2A2426", "#F4EEEA"\)/);
  assert.match(widgetSource, /ROSE = P\("#B4566A", "#E59AAA"\)/);
  const arch = [...walk(render(w, "medium", DEC20))].find(n => n.type === "Path");
  assert.deepEqual([arch.props.fill.light, arch.props.fill.dark], COLORS.rose);
});

test("LK-3 text contrast (WCAG approximation of the checker's rules)", () => {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const over = (fg, bg) => { const a = fg.length > 7 ? parseInt(fg.slice(7, 9), 16) / 255 : 1, f = rgb(fg), b = rgb(bg); return "#" + f.map((v, i) => Math.round(v * a + b[i] * (1 - a)).toString(16).padStart(2, "0")).join(""); };
  const lum = hex => { const c = rgb(hex).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (fg, bg) => { const [x, y] = [lum(over(fg, bg)), lum(bg)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  // Every text color the widget draws, on the background it sits on, in both modes.
  const pairs = {};
  for (const f of [...FAMILIES, "circular", "rectangular", "inline"]) for (const d of [DEC20, at(2027, 4, 20), at(2027, 7, 15)]) {
    for (const n of walk(render(w, f, d))) {
      if (n.type !== "Text" || !n.value || typeof n.props.color !== "object") continue;
      const onRose = n.props.color.light === "#FFFFFF";
      pairs[JSON.stringify(n.props.color)] = { color: n.props.color, bg: onRose ? { light: COLORS.rose[0], dark: COLORS.rose[1] } : { light: COLORS.ground[0], dark: COLORS.ground[1] } };
    }
  }
  assert.ok(Object.keys(pairs).length >= 4, "found the text colors");
  // The two main pairs are always checked, whether or not a render drew them.
  pairs.ink = { color: { light: COLORS.ink[0], dark: COLORS.ink[1] }, bg: { light: COLORS.ground[0], dark: COLORS.ground[1] } };
  pairs.onArch = { color: { light: "#FFFFFF", dark: "#1E1A1B" }, bg: { light: COLORS.rose[0], dark: COLORS.rose[1] } };
  for (const { color, bg } of Object.values(pairs)) for (const mode of ["light", "dark"]) {
    const r = ratio(color[mode], bg[mode]);
    assert.ok(r >= 4.5, `${color[mode]} on ${bg[mode]} (${mode}) is ${r.toFixed(2)}:1, needs 4.5:1`);
  }
});

test("LK-4 count is the largest text and accentable in every size", () => {
  for (const f of ALL.filter(f => f !== "inline")) {
    const nodes = textNodes(render(w, f, DEC20)), count = nodes.find(n => n.value.startsWith("206"));
    assert.ok(count, f);
    assert.equal(Math.max(...nodes.map(fontOf)), fontOf(count), `${f}: count is largest`);
    if (FAMILIES.includes(f)) assert.equal(count.props.accentable, true, `${f}: accentable`);
  }
});

test("AX-1 VoiceOver labels", () => {
  for (const f of MILESTONE_FAMILIES) for (const r of milestoneRows(f, DEC20)) assert.match(r.icon.props.label, /^(Passed|Next|Ahead)$/);
  for (const f of ["small", "circular"]) assert.ok(icons(render(w, f, DEC20)).some(i => i.value === "heart" && i.props.label === "Wedding"), f);
});

test("AX-2 no controls", () => {
  assert.doesNotMatch(widgetSource, /\b(Button|Toggle|Link)\s*\(|\b(action|url)\s*:/);
});
