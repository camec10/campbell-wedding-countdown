// Wedding tasks: the couple's shared Todoist list, ticked off on the Home Screen. Same invitation-card look as Wedding Countdown.
const WEDDING = [2027, 7, 14];   // it comes once: the year is fixed
const PROJECT = "6jCxwq7ppq9hGW5V";   // the shared Todoist project of wedding tasks

{ const call = connector.call, json = t => { try { const x = typeof t === "string" ? JSON.parse(t) : t; return typeof x === "object" ? x : null; } catch {} }, inner = d => (d && Object.keys(d).join() === "result" ? json(d.result) : null); connector.call = async (tool, input) => { const r = await call(tool, input), d = inner(r.data) ?? json(r.text) ?? (r.text[0] === "{" ? json("[" + r.text.replace(/\}\s*\n\{/g, "},{") + "]") : null) ?? r.data; return { text: r.text, data: d?.result === null && Object.keys(d).length === 1 ? null : inner(d) ?? d }; }; }

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P2 = (light, dark) => ({ light, dark });
const GROUND = P2("#FBF6F1", "#1E1A1B"), WELL = P2("#F3E8E1", "#2C2526"), INK = P2("#2A2426", "#F4EEEA"), GRAY = P2("#2A2426B3", "#F4EEEAB3");
const ROSE = P2("#B4566A", "#E59AAA"), ON = P2("#FFFFFF", "#1E1A1B"), LATE_INK = P2("#A3283C", "#FF9C9C");
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const gray = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const pill = (label, color, { font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, t(label, font, "semibold", { color }));
const main = (label, action, args, o) => Button({ action, args }, pill(label, GROUND, { height: 36, padding: { horizontal: 12 }, background: INK, ...o }));
const quiet = (label, action, args, o) => Button({ action, args }, pill(label, INK, { height: 32, padding: { horizontal: 12 }, border: { color: { color: INK, opacity: 0.2 }, width: 1 }, ...o }));
const round = (icon, label, action, o) => Button({ action }, Icon(icon, { label, font: 17, color: GRAY, width: 32, height: 32, frameAlign: "trailing", ...o }));
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const W = dayAt(...WEDDING), EVERY = 30, KEEP = 40, TASK = "https://app.todoist.com/app/task/";

// The arch of the countdown's invitation card, small: a badge that names the subject.
const archPath = (w, h) => { const cy = (w / 2) / h; return [["M", 0, 1], ["L", 0, cy], ["A", 0.5, cy, 0.5, 180, 360], ["L", 1, 1], ["Z"]]; };
const arch = (w, h, ...kids) => ZStack({ width: w, height: h, align: "bottom" }, Path({ d: archPath(w, h), fill: ROSE, width: w, height: h }), VStack({ spacing: 0, padding: { bottom: 6 } }, kids));
const badge = (w = 32, h = 42) => arch(w, h, Icon("heart", { font: w > 30 ? 17 : 13, style: "fill", color: ON, label: "Wedding" }));

const str = v => (typeof v === "string" ? v.trim() : "");
// Another shape throws: an empty list would say "All done".
const rowsOf = ({ data: d }) => { if (!d || !Array.isArray(d.tasks)) throw new Error("find-tasks gave another shape");
  return d.tasks.filter(x => x && x.id && !x.checked && !x.isDeleted).map(x => ({ id: String(x.id), name: str(x.content) || "Untitled", due: str(x.dueDate) })); };
const daysOut = n => n > 0 ? count(n, "day") + " to go" : n === 0 ? "Wedding day" : count(-n, "day") + " married";

widget = {
  layout: 2,
  initialState: { tasks: [], more: false, at: 0, armed: null }, refreshMinutes: EVERY,
  leftOut: { small: ["done", "refresh"] },
  async load(ctx) {
    const r = await connector.call("find-tasks", { projectId: PROJECT, responsibleUserFiltering: "all", limit: KEEP }), all = rowsOf(r);
    ctx.state.tasks = all.slice(0, KEEP); ctx.state.more = all.length > KEEP || !!r.data.hasMore; ctx.state.at = ctx.now;
  },
  timeline(ctx) { const a = ctx.state.armed?.until; return [...(a > ctx.now ? [{ at: a, state: { armed: null } }] : []), ...midnights(ctx.now)]; },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    // The first call can send nothing and throw with confirm: true; the same tap again in 20 s goes through.
    async done(ctx, a) { const s = ctx.state;
      if (!s.tasks.some(x => x.id === a.id)) return;
      try { await connector.call("complete-tasks", { ids: [a.id] }); } catch (e) { if (!e.confirm) throw e; s.armed = { id: a.id, until: ctx.now + 20000 }; return; }
      if (s.more) await widget.load(ctx).catch(() => {});   // the change went through: a failed load must not undo it
      s.tasks = s.tasks.filter(x => x.id !== a.id); s.armed = null;
    },
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), n = W - today;
    const left = x => dayOf(x.due, ctx.timeZone) - today;
    // Due first; undated after; weeks overdue last, so the list leads with what is next.
    const rank = x => { const d = left(x); return isNaN(d) ? 1e6 : d < -14 ? 2e6 + d : d; };
    const list = [...s.tasks].sort((x, y) => rank(x) - rank(y)), many = list.length + (s.more ? "+" : "");
    const late = list.filter(x => left(x) < 0).length, month = list.filter(x => left(x) >= 0 && left(x) < 31).length, later = list.length - late - month;
    const loaded = s.at > 0, done = loaded && !list.length;
    const word = !loaded ? (ctx.loadError ? "Tasks not loaded" : "Waiting for Todoist") : done ? "All done" : list.length === 1 && !s.more ? "task left" : "tasks left";
    const big = !loaded ? "–" : done ? "0" : String(many), root = { containerBackground: { linear: [GROUND, GROUND] }, tint: ROSE, color: INK, lineGap: 3, padding: 4, ...FULL };
    const when = x => { const d = left(x); return isNaN(d) ? "No due date" : d < 0 ? count(-d, "day") + " late" : d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : "Due " + sayDay(today + d, ctx.locale, { month: "short", day: "numeric", ...(d >= 300 ? { year: "numeric" } : {}) }); };
    const due = (x, size) => t(when(x), size, "regular", { color: left(x) < 0 ? LATE_INK : GRAY, fixedSize: true });
    const open = x => Link(TASK + encodeURIComponent(x.id), VStack({ align: "leading", spacing: 4, ...LEFT }, t(x.name, 13, "semibold", { ...LEFT, lineLimit: f === "medium" ? 1 : 2 }), due(x, 13)));
    const armed = x => s.armed?.id === x.id && s.armed.until > ctx.now;
    // From large on a Toggle: a Button on each row runs the iPhone out of memory.
    const key = x => f === "medium" ? (armed(x) ? main : quiet)(armed(x) ? "Tap again" : "Done", "done", { id: x.id }, { width: 88, height: 32, padding: 0, font: 13, frameAlign: "center" })
      : Toggle({ isOn: false, style: "check", action: "done", args: { id: x.id }, font: 17, width: 108, height: 44, frameAlign: "trailing" }, t(armed(x) ? "Tap again" : "Done", 13, "semibold"));
    const again = round("arrow-clockwise", "Refresh", "refresh");
    const H = ctx.height - 40;   // the room inside the margins
    const empty = (h) => VStack({ align: "leading", spacing: 4, height: h, ...LEFT, frameAlign: "topLeading" },
      HStack({ spacing: 8 }, Icon(done ? "check-circle" : "list-checks", { font: 20, style: "duotone", color: ROSE, fill: ROSE })), t(done ? "Every wedding task is done" : "Your Todoist wedding tasks show here", 15, "semibold", { lineLimit: 2 }),
      gray(done ? "New tasks from Todoist show here" : "Loads from your shared project", 15, { lineLimit: 2 }));
    const pages = (rowH, head) => List({ id: "tasks", spacing: 0 },
      Header({ height: 32, padding: { trailing: 36 } }, head),
      list.map(x => HStack({ spacing: 12, height: rowH, ...LEFT }, open(x), key(x))));

    // Small: the count on the Header's line, then 1 task a page; Done waits for medium and up.
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 }, list.length
      ? List({ id: "tasks", spacing: 0 }, Header({ height: 32 }, t(many + " left", 17, "semibold", { contentTransition: "numericText", accentable: true, minScale: 0.8, ...LEFT })),
          list.map(x => Link(TASK + encodeURIComponent(x.id), VStack({ align: "leading", spacing: 4, height: H - 32, ...LEFT }, t(x.name, 15, "semibold", { lineLimit: 3, ...LEFT }), Spacer({ minLength: 0 }), due(x, 13)))))
      : VStack({ align: "leading", spacing: 0, ...FULL, frameAlign: "topLeading" },
          HStack({ align: "top", spacing: 0, ...LEFT }, gray("Wedding"), Spacer({ minLength: 4 }), badge()), Spacer({ minLength: 0 }),
          t(big, 34, "bold", { accentable: true }), t("tasks left", 15, "semibold"), Spacer({ minLength: 4, maxHeight: 4 }),
          gray(word, 13)));

    // Medium: the count of tasks on the Header's line, 2 rows a page.
    const head = t(loaded && !done ? count(many, "task") + " left" : word, 15, "semibold", { contentTransition: "numericText", accentable: true, minScale: 0.8, ...LEFT });
    if (f === "medium") return ZStack({ ...root, align: "topTrailing" }, list.length ? pages((H - 32) / 2, head)
      : VStack({ spacing: 8, ...FULL, frameAlign: "topLeading" }, HStack({ height: 32, ...LEFT, padding: { trailing: 36 } }, head), empty()), again);

    // Large and up: the hero (tasks left beside the arch), then the rows.
    const heroBlock = HStack({ spacing: 12, height: 46, ...LEFT },
      badge(36, 46),
      t(loaded && !done ? count(many, "task") + " left" : word, 28, "bold", { accentable: true, minScale: 0.7, contentTransition: "numericText", ...LEFT }),
      f === "extraWide" ? null : VStack({ height: 46, align: "trailing" }, round("arrow-clockwise", "Refresh", "refresh", { frameAlign: "topTrailing" }), Spacer({ minLength: 0 })));
    const split = HStack({ spacing: 8, ...LEFT }, [["Late", late, LATE_INK], ["Soon", month, INK], ["Later", later, INK]].map(([label, k, c]) =>
      VStack({ align: "leading", spacing: 2, padding: { horizontal: 12, vertical: 8 }, background: WELL, cornerRadius: 16, height: 72, ...LEFT }, gray(label, 15), t(loaded ? k + (s.more ? "+" : "") : "–", 28, "bold", { color: k && label === "Late" ? c : INK }))));
    const rows = room => { const k = Math.max(1, Math.floor((room - 32) / 56)); return list.length ? List({ id: "tasks", spacing: 0 }, Header({ height: 32, padding: { trailing: f === "extraWide" ? 36 : 0 } }, gray("Wedding · " + daysOut(n), 15, { ...LEFT, minScale: 0.8 })), list.map(x => HStack({ spacing: 12, height: (room - 32) / k, ...LEFT }, open(x), key(x)))) : empty(room); };
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ spacing: 16, ...LEFT, maxHeight: "infinity", frameAlign: "topLeading" }, heroBlock, split, Spacer({ minLength: 0 })),
      ZStack({ align: "topTrailing", ...LEFT, maxHeight: "infinity" }, rows(H), again));
    const xl = f === "extraLarge";
    return VStack({ ...root, align: "leading", spacing: 12 }, heroBlock, xl ? split : null, rows(H - 46 - 12 - (xl ? 84 : 0)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const s = ctx.state, k = s.at ? String(s.tasks.length) + (s.more ? "+" : "") : "–"; return VStack({ spacing: 0 }, Icon("list-checks", { font: 13, label: "Wedding tasks" }), Text(k, { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const s = ctx.state, k = s.tasks.length; return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text("Wedding tasks", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(!s.at ? (ctx.loadError ? "Tasks not loaded" : "Waiting for Todoist") : k ? count(k + (s.more ? "+" : ""), "task") + " left" : "All done", { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text(daysOut(W - dayOf(ctx.now, ctx.timeZone)), { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const s = ctx.state, k = s.tasks.length; return Text(!s.at ? "Wedding tasks" : k ? count(k + (s.more ? "+" : ""), "wedding task") + " left" : "Wedding tasks done", { lineLimit: 1, minScale: 0.6 }); },
  },
};
