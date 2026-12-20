// Prints the layout tree the widget draws, for review by people or the spec validator.
// Usage: TZ=America/New_York node test/render.mjs [family|all] [YYYY-MM-DD]
// Families: small medium large extraLarge extraWide circular rectangular inline
// Colors print as light/dark pairs, so one render covers both modes.
import { loadWidget, render, noonOn, FAMILIES } from "./runtime.mjs";

const [fam = "all", date = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
const [y, m, d] = date.split("-").map(Number);
const families = fam === "all" ? [...FAMILIES, "circular", "rectangular", "inline"] : [fam];
const color = c => c && typeof c === "object" ? `${c.light}/${c.dark}` : c;
const KEYS = ["font", "weight", "color", "fill", "style", "label", "accentable", "width", "height", "spacing", "align", "minScale"];

function print(node, depth = 0) {
  const p = node.props || {};
  const attrs = KEYS.filter(k => p[k] !== undefined).map(k => `${k}=${["color", "fill"].includes(k) ? color(p[k]) : JSON.stringify(p[k])}`).join(" ");
  const value = node.value !== undefined ? ` "${node.value}"` : "";
  console.log(`${"  ".repeat(depth)}${node.type}${value}${attrs ? "  [" + attrs + "]" : ""}`);
  for (const c of node.children) print(c, depth + 1);
}

const widget = loadWidget();
for (const f of families) {
  console.log(`\n=== ${f} on ${date} (${process.env.TZ || "America/New_York"}) ===`);
  print(render(widget, f, noonOn(y, m, d)));
}
