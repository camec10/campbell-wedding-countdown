// A small stand-in for the Claude iPhone widget runtime. Each view function
// returns a plain node, so tests can read the text, icons and colors a size draws.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = new URL("../widgets/countdown/", import.meta.url);
export const widgetSource = readFileSync(new URL("widget.js", root), "utf8");
export const widgetJson = JSON.parse(readFileSync(new URL("widget.json", root), "utf8"));
const tasksRoot = new URL("../widgets/tasks/", import.meta.url);
export const tasksSource = readFileSync(new URL("widget.js", tasksRoot), "utf8");
export const tasksJson = JSON.parse(readFileSync(new URL("widget.json", tasksRoot), "utf8"));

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
  // Controls and lists, used by the Wedding Tasks widget.
  Button: container("Button"), Toggle: container("Toggle"), List: container("List"), Header: container("Header"),
  Link: (url, ...kids) => ({ __node: true, type: "Link", value: url, props: {}, children: flat(kids) }),
};

/** Loads widget.js with the process time zone set as the spec asks (TM-8). */
export function loadWidget() {
  const sandbox = { ...VIEWS, Intl, Date, Math, JSON, Map, Array, String, Number, Object, isNaN };
  vm.createContext(sandbox);
  vm.runInContext(widgetSource, sandbox, { filename: fileURLToPath(new URL("widget.js", root)) });
  if (!sandbox.widget) throw new Error("widget.js did not define `widget`");
  return sandbox.widget;
}

/**
 * Loads widgets/tasks/widget.js with a stand-in Todoist connector. `tools` maps a tool name to
 * a function (input) => result data; every call is recorded in `calls`.
 */
export function loadTasksWidget(tools = {}) {
  const calls = [];
  const connector = { call: async (tool, input) => {
    calls.push({ tool, input });
    if (!tools[tool]) throw new Error("no stand-in for " + tool);
    const data = await tools[tool](input);
    return { text: JSON.stringify(data), data };
  } };
  const sandbox = { ...VIEWS, connector, Intl, Date, Math, JSON, Map, Array, String, Number, Object, isNaN, encodeURIComponent };
  vm.createContext(sandbox);
  vm.runInContext(tasksSource, sandbox, { filename: fileURLToPath(new URL("widget.js", tasksRoot)) });
  if (!sandbox.widget) throw new Error("widgets/tasks/widget.js did not define `widget`");
  return { widget: sandbox.widget, calls };
}
export const SIZES = { small: [162, 162], medium: [342, 162], large: [342, 358], extraLarge: [342, 554], extraWide: [742, 358], circular: [58, 58], rectangular: [148, 58], inline: [200, 20] };

export const ZONE = process.env.TZ || "America/New_York";
/** Noon on the given local calendar day in ZONE, as a Date. */
export function noonOn(y, m, d, zone = ZONE) {
  const guess = Date.UTC(y, m - 1, d, 12);
  const local = new Date(new Date(guess).toLocaleString("en-US", { timeZone: zone }));
  const utc = new Date(new Date(guess).toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess - (local - utc));
}
export const ctxFor = (family, now, zone = ZONE, state = {}) => ({ family, now: +now, timeZone: zone, locale: "en-US", state, width: SIZES[family]?.[0], height: SIZES[family]?.[1] });

export const FAMILIES = ["small", "medium", "large", "extraLarge", "extraWide"];
export function render(widget, family, now, zone, state) {
  const ctx = ctxFor(family, now, zone, state);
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
