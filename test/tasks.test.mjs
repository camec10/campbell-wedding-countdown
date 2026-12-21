// Automated checks for the Wedding Tasks widget section of docs/capability-spec.md (IDs TK-*).
// The Todoist connector is a stand-in: sample tasks below, shaped as Todoist's find-tasks returns them.
// Not covered here: TK-INV-5 (the widget skill's own check.mjs) and how iOS draws the List's page arrows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROJECT, SAMPLE } from "./tasks-sample.mjs";
import { loadTasksWidget, render, ctxFor, texts, textNodes, icons, walk, noonOn, tasksSource, tasksJson } from "./runtime.mjs";

const DEC20 = noonOn(2026, 12, 20);
const findTasks = (tasks = SAMPLE, hasMore = false) => () => ({ tasks, hasMore });
const HOME = ["small", "medium", "large", "extraLarge", "extraWide"];

/** Loads the widget, runs load() as the iPhone does, and returns the widget, its state and the calls made. */
async function loaded(tasks, hasMore, extra = {}) {
  const { widget, calls } = loadTasksWidget({ "find-tasks": findTasks(tasks, hasMore), ...extra });
  const state = structuredClone(widget.initialState);
  await widget.load({ ...ctxFor("large", DEC20), state });
  return { widget, state, calls };
}
const draw = (w, family, state, now = DEC20) => render(w, family, now, undefined, state);
/** The tasks a family lists, in order: [{ name, due, control }]. */
function rows(node) {
  const out = [];
  for (const n of walk(node)) {
    if (n.type !== "List") continue;
    for (const row of n.children.filter(c => c.type !== "Header")) {
      const t = texts(row), control = [...walk(row)].find(c => c.type === "Button" || c.type === "Toggle");
      out.push({ name: t[0], due: t[1], control, link: [...walk(row)].find(c => c.type === "Link")?.value, word: control ? texts(control)[0] : null });
    }
  }
  return out;
}
const header = node => texts([...walk(node)].find(n => n.type === "Header"));

// ---------- Fixed facts ----------
test("TK-INV-1 widget is named Wedding Tasks", () => assert.equal(tasksJson.name, "Wedding Tasks"));

test("TK-INV-2 Todoist connector only: two tools, one project, one link host, no pictures, fetch, location or settings", async () => {
  assert.deepEqual({ ...tasksJson.connector, tools: [...tasksJson.connector.tools] }, { name: "Todoist", tools: ["find-tasks", "complete-tasks"] });
  assert.deepEqual(tasksJson.hosts, ["app.todoist.com"]);
  assert.equal(tasksJson.location, false);
  assert.deepEqual(tasksJson.settings, []);
  assert.doesNotMatch(tasksSource, /\bfetch\s*\(|\bImage\s*\(|claude\.ask|location\.current/);
  const { calls } = await loaded();
  assert.deepEqual(calls.map(c => c.tool), ["find-tasks"]);
  assert.deepEqual({ ...calls[0].input }, { projectId: PROJECT, responsibleUserFiltering: "all", limit: 40 });
  // Completed, deleted and id-less tasks are left out; a blank name reads "Untitled".
  const odd = [...SAMPLE, { id: "b1", content: "Done one", checked: true }, { id: "b2", content: "Gone", isDeleted: true }, { content: "No id" }, { id: "b3", content: "   " }];
  const o = await loaded(odd);
  assert.equal(o.state.tasks.length, 8);
  assert.deepEqual(o.state.tasks.filter(x => x.id === "b3").map(x => x.name), ["Untitled"]);
  assert.equal(header(draw(o.widget, "medium", o.state))[0], "8 tasks left");
});

test("TK-INV-3 same palette as the countdown, with the rose arch and filled heart", async () => {
  assert.match(tasksSource, /GROUND = P2\("#FBF6F1", "#1E1A1B"\)/);
  assert.match(tasksSource, /INK = P2\("#2A2426", "#F4EEEA"\)/);
  assert.match(tasksSource, /ROSE = P2\("#B4566A", "#E59AAA"\)/);
  const { widget, state } = await loaded();
  for (const f of ["large", "extraLarge", "extraWide"]) {
    const node = draw(widget, f, state);
    assert.ok([...walk(node)].some(n => n.type === "Path" && n.props.fill?.light === "#B4566A"), f + ": arch");
    assert.ok(icons(node).some(i => i.value === "heart" && i.props.style === "fill" && i.props.label === "Wedding"), f + ": heart");
  }
});

test("TK-INV-4 reloads every 30 minutes and moves to the next day at local midnight", async () => {
  assert.equal(loadTasksWidget().widget.refreshMinutes, 30);
  const { widget, state } = await loaded();
  const entries = widget.timeline({ now: +DEC20, timeZone: "America/New_York", state });
  assert.equal(entries.length, 3);
  entries.forEach((e, i) => { const d = new Date(e.at); assert.deepEqual([d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()], [21 + i, 0, 0, 1]); });
});

// ---------- Sizes ----------
test("TK-SM-1 small: \"N left\" header and one task a page with its due line, no Done", async () => {
  const { widget, state } = await loaded(), node = draw(widget, "small", state);
  assert.deepEqual(header(node), ["7 left"]);
  const r = rows(node);
  assert.equal(r.length, 7);
  assert.deepEqual([r[0].name, r[0].due], ["Taste cakes", "2 days late"]);
  assert.ok(r.every(x => !x.control), "no Done in small");
  assert.deepEqual([...widget.leftOut.small], ["done", "refresh"]);
});

test("TK-MD-1 medium: \"N tasks left\" header with Refresh, rows with a Done button", async () => {
  const { widget, state } = await loaded(), node = draw(widget, "medium", state);
  assert.deepEqual(header(node), ["7 tasks left"]);
  assert.ok([...walk(node)].some(n => n.type === "Button" && n.props.action === "refresh"), "refresh");
  const r = rows(node);
  assert.equal(r.length, 7);
  assert.ok(r.every(x => x.control?.type === "Button" && x.control.props.action === "done" && x.word === "Done"));
});

test("TK-LG-1 large: arch, \"N tasks left\", wedding line on the list header, rows with a Done check", async () => {
  const { widget, state } = await loaded(), node = draw(widget, "large", state), t = texts(node);
  assert.equal(t[0], "7 tasks left");
  assert.deepEqual(header(node), ["Wedding · 206 days to go"]);
  const r = rows(node);
  assert.equal(r.length, 7);
  assert.ok(r.every(x => x.control?.type === "Toggle" && x.control.props.style === "check" && x.control.props.isOn === false && x.word === "Done"));
  assert.ok([...walk(node)].some(n => n.type === "Button" && n.props.action === "refresh"), "refresh");
});

test("TK-XL-1 extra large: large plus Late, Soon and Later counts", async () => {
  const { widget, state } = await loaded(), t = texts(draw(widget, "extraLarge", state));
  // Late: Dec 18 and Nov 1. Soon (today to 30 days): Dec 20, Dec 21, Jan 10. Later: Jan 31 and no date.
  for (const [label, k] of [["Late", "2"], ["Soon", "3"], ["Later", "2"]]) assert.equal(t[t.indexOf(label) + 1], k, label);
  assert.equal(rows(draw(widget, "extraLarge", state)).length, 7);
  // The three boxes are filled with the soft rose-ivory well color.
  const boxes = [...walk(draw(widget, "extraLarge", state))].filter(n => n.type === "VStack" && n.props.background?.light);
  assert.equal(boxes.length, 3);
  for (const b of boxes) assert.deepEqual([b.props.background.light, b.props.background.dark], ["#F3E8E1", "#2C2526"]);
  // The Late number is rose-red when it isn't 0, plain ink at 0.
  const lateNumber = st => { const n = textNodes(draw(widget, "extraLarge", st)), i = n.findIndex(x => x.value === "Late"); return n[i + 1]; };
  assert.deepEqual([lateNumber(state).props.color.light, lateNumber(state).props.color.dark], ["#A3283C", "#FF9C9C"]);
  const onTime = await loaded(SAMPLE.filter(x => !x.dueDate || x.dueDate >= "2026-12-20"));
  assert.equal(lateNumber(onTime.state).value, "0");
  assert.deepEqual([lateNumber(onTime.state).props.color.light, lateNumber(onTime.state).props.color.dark], ["#2A2426", "#F4EEEA"]);
  // More than 40 open tasks: only 40 are read, so each count is "at least" and gets a "+", 0 included.
  const full = await loaded(Array.from({ length: 40 }, (_, i) => ({ id: "m" + i, content: "Task " + i, projectId: PROJECT })), true);
  for (const f of ["extraLarge", "extraWide"]) { const xt = texts(draw(full.widget, f, full.state));
    for (const [label, k] of [["Late", "0+"], ["Soon", "0+"], ["Later", "40+"]]) assert.equal(xt[xt.indexOf(label) + 1], k, f + " " + label); }
});

test("TK-IP-1 iPad: hero and counts on the left, the list with Refresh on the right", async () => {
  const { widget, state } = await loaded(), node = draw(widget, "extraWide", state);
  assert.equal(node.type, "HStack");
  const [left, right] = node.children;
  assert.equal(texts(left)[0], "7 tasks left");
  for (const label of ["Late", "Soon", "Later"]) assert.ok(texts(left).includes(label));
  assert.equal(rows(right).length, 7);
  assert.ok([...walk(right)].some(n => n.type === "Button" && n.props.action === "refresh"));
});

test("TK-LS-1..3 Lock Screen", async () => {
  const { widget, state } = await loaded(), ctx = f => ({ ...ctxFor(f, DEC20), state });
  const circ = widget.lockScreen.circular(ctx("circular"));
  assert.equal(icons(circ)[0].value, "list-checks");
  assert.deepEqual(texts(circ), ["7"]);
  assert.deepEqual(texts(widget.lockScreen.rectangular(ctx("rectangular"))), ["Wedding tasks", "7 tasks left", "206 days to go"]);
  assert.deepEqual(texts(widget.lockScreen.inline(ctx("inline"))), ["7 wedding tasks left"]);
});

// ---------- Behavior ----------
test("TK-OR-1 order: by due date, undated next, more than 14 days overdue last", async () => {
  const { widget, state } = await loaded();
  for (const f of HOME) assert.deepEqual(rows(draw(widget, f, state)).map(r => r.name),
    ["Taste cakes", "Pick the first dance", "Choose the officiant", "Book the florist", "Send save-the-dates", "Plan the honeymoon", "Mail the venue deposit"], f);
});

test("TK-DU-1 due line wording, late in red", async () => {
  const { widget, state } = await loaded(), r = rows(draw(widget, "large", state));
  assert.deepEqual(r.map(x => x.due), ["2 days late", "Due today", "Due tomorrow", "Due Jan 10", "Due Jan 31", "No due date", "49 days late"]);
  const late = textNodes(draw(widget, "large", state)).find(n => n.value === "2 days late");
  assert.deepEqual([late.props.color.light, late.props.color.dark], ["#A3283C", "#FF9C9C"]);
  // 300 or more days ahead: the year shows.
  const far = await loaded([{ id: "f1", content: "Plan the first anniversary", dueDate: "2028-01-10" }, { id: "f2", content: "Send thank-you cards", dueDate: "2027-10-01" }]);
  assert.deepEqual(rows(draw(far.widget, "large", far.state)).map(x => x.due), ["Due Oct 1", "Due Jan 10, 2028"]);
});

test("TK-DN-1 Done completes the task in Todoist and removes its row; a confirmation shows \"Tap again\"", async () => {
  let ask = true;
  const complete = input => { if (ask) { ask = false; throw Object.assign(new Error("confirm"), { confirm: true }); } return { completed: input.ids }; };
  const { widget, state, calls } = await loaded(SAMPLE, false, { "complete-tasks": complete });
  const ctx = { ...ctxFor("medium", DEC20), state };
  // First tap: the iPhone asks to confirm, nothing is completed yet.
  await widget.actions.done(ctx, { id: "a4" });
  assert.equal(state.tasks.length, 7);
  const armedRow = rows(draw(widget, "medium", state)).find(r => r.name === "Taste cakes"), restRow = rows(draw(widget, "medium", state)).find(r => r.name === "Book the florist");
  assert.equal(armedRow.word, "Tap again");
  // Medium: the armed button is a filled ink pill with ivory text; the others stay outlined.
  const pillOf = r => r.control.children[0];
  assert.deepEqual([pillOf(armedRow).props.background.light, pillOf(armedRow).props.background.dark], ["#2A2426", "#F4EEEA"]);
  assert.deepEqual([textNodes(pillOf(armedRow))[0].props.color.light, textNodes(pillOf(armedRow))[0].props.color.dark], ["#FBF6F1", "#1E1A1B"]);
  assert.equal(pillOf(restRow).props.background, undefined); assert.ok(pillOf(restRow).props.border);
  // Large and up: only the check's word changes.
  const big = rows(draw(widget, "large", state)).find(r => r.name === "Taste cakes");
  assert.equal(big.control.type, "Toggle"); assert.equal(big.word, "Tap again");
  assert.ok(widget.timeline({ now: +DEC20, timeZone: "America/New_York", state }).some(e => e.at === state.armed.until && e.state.armed === null), "Tap again ends after 20 s");
  // Second tap in time: completed and gone.
  await widget.actions.done(ctx, { id: "a4" });
  assert.deepEqual(calls.filter(c => c.tool === "complete-tasks").map(c => [...c.input.ids]), [["a4"], ["a4"]]);
  assert.ok(!state.tasks.some(x => x.id === "a4"));
  assert.equal(state.armed, null);
  assert.deepEqual(header(draw(widget, "medium", state)), ["6 tasks left"]);
  // A task that is no longer listed is not sent again.
  await widget.actions.done(ctx, { id: "a4" });
  assert.equal(calls.filter(c => c.tool === "complete-tasks").length, 2);
});

test("TK-LN-1 a task opens itself in Todoist", async () => {
  const { widget, state } = await loaded();
  for (const f of HOME) for (const r of rows(draw(widget, f, state))) assert.match(r.link, /^https:\/\/app\.todoist\.com\/app\/task\/a\d$/, f);
});

test("TK-ST-1 Home Screen states: waiting, not loaded, all done, more than 40, wrong shape", async () => {
  const { widget } = loadTasksWidget();
  const fresh = structuredClone(widget.initialState);
  const failed = f => widget.render({ ...ctxFor(f, DEC20), state: fresh, loadError: "offline" });
  const WAIT = ["Your Todoist wedding tasks show here", "Loads from your shared project"];
  const DONE = ["Every wedding task is done", "New tasks from Todoist show here"];
  for (const f of HOME) {
    const wait = texts(draw(widget, f, fresh)), fail = texts(failed(f));
    assert.ok(wait.includes("Waiting for Todoist"), f); assert.ok(fail.includes("Tasks not loaded"), f);
    if (f !== "small") for (const line of WAIT) { assert.ok(wait.includes(line), f + ": " + line); assert.ok(fail.includes(line), f + ": " + line); }
    if (f !== "small") assert.ok(icons(draw(widget, f, fresh)).some(i => i.value === "list-checks" && i.props.color.light === "#B4566A"), f);
  }
  // Small with no rows: label, arch badge, "–" over "tasks left", then the state.
  const small = draw(widget, "small", fresh);
  assert.deepEqual(texts(small), ["Wedding", "–", "tasks left", "Waiting for Todoist"]);
  assert.ok(icons(small).some(i => i.value === "heart" && i.props.label === "Wedding"));
  const none = await loaded([]);
  for (const f of HOME) {
    const t = texts(draw(none.widget, f, none.state));
    assert.ok(t.includes("All done"), f);
    if (f !== "small") { for (const line of DONE) assert.ok(t.includes(line), f + ": " + line);
      assert.ok(icons(draw(none.widget, f, none.state)).some(i => i.value === "check-circle" && i.props.color.light === "#B4566A"), f); }
  }
  assert.deepEqual(texts(draw(none.widget, "small", none.state)), ["Wedding", "0", "tasks left", "All done"]);
  const many = Array.from({ length: 40 }, (_, i) => ({ id: "m" + i, content: "Task " + i, projectId: PROJECT }));
  const full = await loaded(many, true);
  assert.deepEqual(header(draw(full.widget, "medium", full.state)), ["40+ tasks left"]);
  await assert.rejects(loaded(null), /another shape/);
});

test("TK-LS-4 Lock Screen states: before the first load and with no open tasks", async () => {
  const { widget } = loadTasksWidget();
  const fresh = structuredClone(widget.initialState), ls = (f, state, loadError) => texts(widget.lockScreen[f]({ ...ctxFor(f, DEC20), state, loadError }));
  assert.deepEqual(ls("circular", fresh), ["–"]);
  assert.equal(ls("rectangular", fresh)[1], "Waiting for Todoist");
  assert.equal(ls("rectangular", fresh, "offline")[1], "Tasks not loaded");
  assert.deepEqual(ls("inline", fresh), ["Wedding tasks"]);
  const none = await loaded([]);
  assert.deepEqual(ls("circular", none.state), ["0"]);
  assert.equal(ls("rectangular", none.state)[1], "All done");
  assert.deepEqual(ls("inline", none.state), ["Wedding tasks done"]);
});

test("TK-AX-1 VoiceOver labels", async () => {
  const { widget, state } = await loaded();
  for (const f of ["medium", "large", "extraLarge", "extraWide"]) {
    const refresh = [...walk(draw(widget, f, state))].find(n => n.type === "Button" && n.props.action === "refresh");
    assert.equal(refresh.children[0].props.label, "Refresh", f);
  }
  assert.ok(icons(draw(widget, "large", state)).some(i => i.value === "heart" && i.props.label === "Wedding"));
  const circ = widget.lockScreen.circular({ ...ctxFor("small", DEC20), family: "accessoryCircular", state });
  assert.ok(icons(circ).some(i => i.value === "list-checks" && i.props.label === "Wedding tasks"));
});

test("TK-CT-1 every text color reaches 4.5:1 on its background, in both modes", async () => {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const over = (fg, bg) => { const a = fg.length > 7 ? parseInt(fg.slice(7, 9), 16) / 255 : 1, f = rgb(fg), b = rgb(bg); return "#" + f.map((v, i) => Math.round(v * a + b[i] * (1 - a)).toString(16).padStart(2, "0")).join(""); };
  const lum = hex => { const c = rgb(hex).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (fg, bg) => { const [x, y] = [lum(over(fg, bg)), lum(bg)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const GROUND = { light: "#FBF6F1", dark: "#1E1A1B" };
  const { widget, state } = await loaded();
  await widget.actions.done({ ...ctxFor("medium", DEC20), state }, { id: "zz" }); // no such task: nothing changes
  state.armed = { id: "a4", until: +DEC20 + 20000 }; // draw "Tap again" too
  let checked = 0;
  const visit = (node, bg) => {
    const here = node.props?.background && typeof node.props.background === "object" && node.props.background.light ? node.props.background : bg;
    if (node.type === "Text" && node.value && node.props.color?.light) {
      for (const mode of ["light", "dark"]) { const r = ratio(node.props.color[mode], here[mode]); assert.ok(r >= 4.5, `"${node.value}" ${node.props.color[mode]} on ${here[mode]} (${mode}) is ${r.toFixed(2)}:1`); }
      checked++;
    }
    // Text on the arch is white / plum-black on rose: the arch's own pair.
    const onArch = node.type === "ZStack" && node.children.some(c => c.type === "Path");
    for (const c of node.children) visit(c, onArch ? { light: "#B4566A", dark: "#E59AAA" } : here);
  };
  for (const f of HOME) visit(draw(widget, f, state), GROUND);
  assert.ok(checked > 20);
});

test("TK-TM-1..3 the wedding line on Dec 20, 2026, the wedding day and the day after", async () => {
  const { widget, state } = await loaded();
  for (const [day, words] of [[DEC20, "206 days to go"], [noonOn(2027, 7, 14), "Wedding day"], [noonOn(2027, 7, 15), "1 day married"]]) {
    assert.deepEqual(header(draw(widget, "large", state, day)), ["Wedding · " + words]);
    assert.equal(texts(widget.lockScreen.rectangular({ ...ctxFor("rectangular", day), state }))[2], words);
  }
});
