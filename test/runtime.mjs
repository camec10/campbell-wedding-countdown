// A small stand-in for the Claude iPhone widget runtime. Each view function
// returns a plain node, so tests can read the text, icons and colors a size draws.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = new URL("../widget/", import.meta.url);
export const widgetSource = readFileSync(new URL("widget.js", root), "utf8");
export const widgetJson = JSON.parse(readFileSync(new URL("widget.json", root), "utf8"));

const isProps = a => a && typeof a === "object" && !Array.isArray(a) && !a.__node;
const flat = kids => kids.flat(Infinity).filter(k => k != null && k !== false);
const container = type => (...args) => {
  const props = isProps(args[0]) ? args.shift() : {};
  return { __node: true, type, props, children: flat(args) };
};
const leaf = type => (value, props = {}) => ({ __node: true, type, value, props, children: [] });
const shape = type => (props = {}) => ({ __node: true, type, props, children: [] });

const VIEWS = {
  VStack: container("VStack"), HStack: container("HStack"), ZStack: container("ZStack"),
  Grid: container("Grid"), GridRow: container("GridRow"),
  Text: leaf("Text"), Icon: leaf("Icon"), Image: leaf("Image"),
  Path: shape("Path"), Circle: shape("Circle"), Rectangle: shape("Rectangle"), Spacer: shape("Spacer"),
};

/** Loads widget.js with the process time zone set as the spec asks (TM-8). */
export function loadWidget() {
  const sandbox = { ...VIEWS, Intl, Date, Math, JSON, Map, Array, String, Number, Object, isNaN };
  vm.createContext(sandbox);
  vm.runInContext(widgetSource, sandbox, { filename: fileURLToPath(new URL("widget.js", root)) });
  if (!sandbox.widget) throw new Error("widget.js did not define `widget`");
  return sandbox.widget;
}

export const ZONE = process.env.TZ || "America/New_York";
/** Noon on the given local calendar day in ZONE, as a Date. */
export function noonOn(y, m, d, zone = ZONE) {
  const guess = Date.UTC(y, m - 1, d, 12);
  const local = new Date(new Date(guess).toLocaleString("en-US", { timeZone: zone }));
  const utc = new Date(new Date(guess).toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess - (local - utc));
}
export const ctxFor = (family, now, zone = ZONE) => ({ family, now, timeZone: zone, locale: "en-US", state: {} });

export const FAMILIES = ["small", "medium", "large", "extraLarge", "extraWide"];
export function render(widget, family, now, zone) {
  const ctx = ctxFor(family, now, zone);
  if (family === "circular" || family === "rectangular" || family === "inline") return widget.lockScreen[family](ctx);
  return widget.render(ctx);
}

export function* walk(node) {
  if (!node || !node.__node) return;
  yield node;
  for (const c of node.children) yield* walk(c);
}
export const texts = node => [...walk(node)].filter(n => n.type === "Text").map(n => n.value).filter(s => s !== "");
export const textNodes = node => [...walk(node)].filter(n => n.type === "Text" && n.value !== "");
export const icons = node => [...walk(node)].filter(n => n.type === "Icon");
export const fontOf = n => n.props.font ?? 17;
