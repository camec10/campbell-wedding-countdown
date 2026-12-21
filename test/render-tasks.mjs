// Prints the layout tree the Wedding Tasks widget draws, for review by people or the spec validator.
// Usage: TZ=America/New_York node test/render-tasks.mjs [family|all] [YYYY-MM-DD] [sample|none|waiting|failed|many]
// Families: small medium large extraLarge extraWide circular rectangular inline
// Data: "sample" (default) loads the made-up tasks in test/tasks-sample.mjs through a stand-in Todoist
// connector; "none" an empty project; "waiting" before the first load; "failed" a first load that failed;
// "many" more than 40 tasks. Colors print as light/dark pairs, so one render covers both modes.
import { loadTasksWidget, ctxFor, noonOn, FAMILIES } from "./runtime.mjs";
import { SAMPLE, PROJECT } from "./tasks-sample.mjs";

const [fam = "all", date = new Date().toISOString().slice(0, 10), data = "sample"] = process.argv.slice(2);
const [y, m, d] = date.split("-").map(Number), now = noonOn(y, m, d);
const families = fam === "all" ? [...FAMILIES, "circular", "rectangular", "inline"] : [fam];
const color = c => c && typeof c === "object" ? `${c.light}/${c.dark}` : c;
const KEYS = ["font", "weight", "color", "fill", "style", "label", "action", "args", "isOn", "accentable", "width", "height", "spacing", "align", "lineLimit", "minScale"];

function print(node, depth = 0) {
  const p = node.props || {};
  const attrs = KEYS.filter(k => p[k] !== undefined).map(k => `${k}=${["color", "fill"].includes(k) ? color(p[k]) : JSON.stringify(p[k])}`).join(" ");
  const value = node.value !== undefined ? ` "${node.value}"` : "";
  console.log(`${"  ".repeat(depth)}${node.type}${value}${attrs ? "  [" + attrs + "]" : ""}`);
  for (const c of node.children) print(c, depth + 1);
}

const tasks = data === "none" ? [] : data === "many" ? Array.from({ length: 40 }, (_, i) => ({ id: "m" + i, content: "Task " + (i + 1), projectId: PROJECT })) : SAMPLE;
const { widget } = loadTasksWidget({ "find-tasks": () => ({ tasks, hasMore: data === "many" }) });
const state = structuredClone(widget.initialState);
if (data !== "waiting" && data !== "failed") await widget.load({ ...ctxFor("large", now), state });
for (const f of families) {
  console.log(`\n=== ${f} on ${date} (${process.env.TZ || "America/New_York"}), data: ${data} ===`);
  const ctx = { ...ctxFor(f, now, undefined, state), loadError: data === "failed" ? "offline" : undefined };
  print(["circular", "rectangular", "inline"].includes(f) ? widget.lockScreen[f](ctx) : widget.render(ctx));
}
