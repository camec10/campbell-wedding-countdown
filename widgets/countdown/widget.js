// Wedding countdown: days to July 14, 2027, under an arch like an invitation card.
const WEDDING = [2027, 7, 14];   // it comes once: the year is fixed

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
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysUntil = (when, now, zone) => dayOf(when, zone) - dayOf(now, zone);
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const monthGrid = (year, month, firstWeekday = 0) => { const first = weekOf(dayAt(year, month, 1), firstWeekday)[0], weeks = Math.ceil((dayAt(year, month + 1, 1) - first) / 7); return Array.from({ length: weeks }, (_, w) => daysFrom(first + w * 7, 7).map(day => ({ day, n: partsOf(day).n, inMonth: partsOf(day).month === (month + 11) % 12 + 1 }))); };
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark });
const GROUND = P("#FBF6F1", "#1E1A1B"), INK = P("#2A2426", "#F4EEEA"), GRAY = P("#2A2426B3", "#F4EEEAB3"), MUTED = P("#2A2426A8", "#F4EEEA8C");
const ROSE = P("#B4566A", "#E59AAA"), ON = P("#FFFFFF", "#1E1A1B");
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const W = dayAt(...WEDDING);
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const gray = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });

// The arch: 1 flat shape, its top a half circle, as a window of Florence or a card's frame.
const archPath = (w, h) => { const cy = (w / 2) / h; return [["M", 0, 1], ["L", 0, cy], ["A", 0.5, cy, 0.5, 180, 360], ["L", 1, 1], ["Z"]]; };
const arch = (w, h, ...kids) => ZStack({ width: w, height: h },
  Path({ d: archPath(w, h), fill: ROSE, width: w, height: h }),
  VStack({ spacing: 0, padding: { top: w * 0.3 } }, kids));

// The couple in Florence fills the arch's top, like a window, and fades into rose behind the count.
const PHOTO = "https://raw.githubusercontent.com/camec10/campbell-wedding-countdown/main/assets/florence.jpg";
const FADE = { linear: [P("#B4566A00", "#E59AAA00"), ROSE], from: "top", to: "bottom" };
const photoArch = (w, h, ...kids) => ZStack({ width: w, height: h, align: "bottom" },
  Path({ d: archPath(w, h), fill: ROSE, width: w, height: h }),
  ZStack({ width: w, height: h, align: "top" }, Image(PHOTO, { mode: "fill", media: true, width: w, height: h, clip: "capsule", label: "Our photo in Florence" })),
  VStack({ spacing: 0, width: w },
    Rectangle({ fill: FADE, width: w, height: 22 }),
    VStack({ spacing: 0, width: w, padding: { top: 2, bottom: 8 }, background: ROSE }, kids)));

const countOf = n => n > 0 ? { big: String(n), unit: n === 1 ? "day to go" : "days to go" }
  : n === 0 ? { big: "Today", unit: "is the day" } : { big: String(-n), unit: -n === 1 ? "day married" : "days married" };
const weeksOf = n => n >= 7 ? count(Math.floor(n / 7), "week") + (n % 7 ? ", " + count(n % 7, "day") : "") : null;

const MILESTONES = [["200-day mark", W - 200, true], ["Six months out", dayAt(2027, 1, 14)], ["100-day mark", W - 100], ["50-day mark", W - 50, true], ["One month out", dayAt(2027, 6, 14)], ["One week out", W - 7], ["Wedding day", W]];

const milestones = (ctx, all) => {
  const today = dayOf(ctx.now, ctx.timeZone), list = MILESTONES.filter(m => all || !m[2]), next = list.find(m => m[1] >= today);
  return VStack({ spacing: 0, ...LEFT }, list.map(([name, day]) => {
    const past = day < today, isNext = next && next[1] === day;
    return HStack({ spacing: 10, height: 32, ...LEFT },
      Icon(past ? "check" : "heart", { font: 17, width: 20, style: isNext ? "fill" : "regular", color: past ? MUTED : isNext ? ROSE : GRAY, label: past ? "Passed" : isNext ? "Next" : "Ahead" }),
      t(name, 15, isNext ? "semibold" : "regular", { color: past ? MUTED : INK, ...LEFT }),
      gray(sayDay(day, ctx.locale, { month: "short", day: "numeric" }), 15, { fixedSize: true, color: past ? MUTED : GRAY }));
  }));
};

const calendar = (ctx, width, cell) => {
  const cw = width / 7, box = { width: cw, height: cell };
  return VStack({ align: "leading", spacing: 4 },
    t(sayDay(W, ctx.locale, { month: "long", year: "numeric" }), 15, "semibold"),
    Grid({ hSpacing: 0, vSpacing: 0 },
      GridRow(weekdayLabels(ctx.locale).map(l => t(l, 13, "regular", { color: MUTED, ...box }))),
      monthGrid(...WEDDING.slice(0, 2)).map(week => GridRow(week.map(c => !c.inMonth ? Text("", box)
        : c.day === W ? ZStack(box, Circle({ fill: ROSE, width: cell, height: cell }), t(c.n, 13, "bold", { color: ON }))
        : t(c.n, 13, "regular", box))))));
};

const hero = (ctx, n, aw, ah, big) => {
  const c = countOf(n), weeks = n > 0 ? weeksOf(n) : null;
  return HStack({ spacing: 16, align: "center", ...LEFT },
    photoArch(aw, ah, t(c.big, c.big.length > 3 ? 28 : big, "bold", { color: ON, contentTransition: "numericText", accentable: true, minScale: 0.8 }), t(c.unit, 15, "semibold", { color: ON, minScale: 0.8 })),
    VStack({ align: "leading", spacing: 6, ...LEFT },
      gray(n < 0 ? "Married on" : "Our wedding"),
      t(sayDay(W, ctx.locale, { weekday: "long" }), 20, "semibold"),
      t(sayDay(W, ctx.locale, { month: "long", day: "numeric", year: "numeric" }), 20, "semibold", { minScale: 0.8 }),
      weeks ? gray(weeks) : null));
};

const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: ROSE, color: INK, lineGap: 3, padding: 4, ...FULL };

widget = {
  layout: 2,
  initialState: {}, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  render(ctx) {
    const f = ctx.family, n = daysUntil(W, ctx.now, ctx.timeZone), c = countOf(n);
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 },
      HStack({ align: "top", spacing: 0, ...LEFT }, gray(n < 0 ? "Married" : "Wedding"), Spacer({ minLength: 4 }),
        arch(32, 42, Icon("heart", { font: 17, style: "fill", color: ON, label: "Wedding" }))),
      Spacer({ minLength: 0 }),
      t(c.big, 34, "bold", { contentTransition: "numericText", accentable: true }),
      t(c.unit, 15, "semibold"), Spacer({ minLength: 4, maxHeight: 4 }),
      gray(sayDay(W, ctx.locale, { month: "short", day: "numeric", year: "numeric" }), 13));
    if (f === "medium") return HStack({ ...root, spacing: 16, align: "center" },
      photoArch(100, 122, t(c.big, c.big.length > 3 ? 28 : 34, "bold", { color: ON, contentTransition: "numericText", accentable: true }), t(c.unit, 15, "semibold", { color: ON, minScale: 0.8 })),
      VStack({ align: "leading", spacing: 6, ...LEFT },
        gray(n < 0 ? "Married on" : "Our wedding"),
        t(sayDay(W, ctx.locale, { month: "long", day: "numeric", year: "numeric" }), 20, "semibold", { minScale: 0.8 }),
        gray(sayDay(W, ctx.locale, { weekday: "long" })),
        n > 0 && weeksOf(n) ? gray(weeksOf(n)) : null));
    if (f === "extraWide") return HStack({ ...root, align: "top", spacing: 32 },
      VStack({ spacing: 16, ...LEFT }, hero(ctx, n, 112, 130, 34), calendar(ctx, 327, 22)),
      VStack({ spacing: 0, ...LEFT }, milestones(ctx, true)));
    const xl = f === "extraLarge";
    return VStack({ ...root, align: "leading", spacing: 16 },
      hero(ctx, n, 112, 130, 34), milestones(ctx, false), xl ? calendar(ctx, 294, 22) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const c = countOf(daysUntil(W, ctx.now, ctx.timeZone)); return VStack({ spacing: 0 }, Icon("heart", { font: 13, style: "fill", label: "Wedding" }), t(c.big, c.big.length > 3 ? 13 : 20, "bold", { color: "primary", minScale: 0.6 })); },
    rectangular: ctx => { const n = daysUntil(W, ctx.now, ctx.timeZone), c = countOf(n); return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text(n < 0 ? "Married" : "Wedding", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(c.big + " " + c.unit, { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text(sayDay(W, ctx.locale, { month: "short", day: "numeric", year: "numeric" }), { font: 15, lineLimit: 1, color: "secondary" })); },
    inline: ctx => { const n = daysUntil(W, ctx.now, ctx.timeZone); return Text(n > 0 ? count(n, "day") + " to the wedding" : n === 0 ? "Wedding day!" : count(-n, "day") + " married", { lineLimit: 1, minScale: 0.6 }); },
  },
};
