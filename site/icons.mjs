// Small black-and-white line icons for the Schedule page (WS-PG-3). Drawn for this site (no outside artwork, so no licence to track).
// Each is the inside of a 24x24 SVG drawn with a thin round stroke in the text colour, shown large and centred above the event name. Pure, no file access.
export const ICONS = {
  calendar: ["Calendar with a heart", '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M12 18.5s-3.5-2-3.5-4.2a1.8 1.8 0 0 1 3.5-.6 1.8 1.8 0 0 1 3.5.6c0 2.2-3.5 4.2-3.5 4.2z"/>'],
  plate: ["Plate with fork and knife", '<circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="3.3"/><path d="M2 3v5.5M3.33 3v5.5M4.67 3v5.5M6 3v5.5M2 8.5c0 1.8 1 2.7 2 3M6 8.5c0 1.8-1 2.7-2 3M3.4 11.8c0 3.2-.3 5.6-.3 7.4a.9.9 0 0 0 1.8 0c0-1.8-.3-4.2-.3-7.4M21 21V3c-1.7 1.2-2.5 3.5-2.5 6.5H21"/>'],
  key: ["Key (check in)", '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.5 2.5M14.5 8.5L17 11"/>'],
  pizza: ["Pizza", '<path d="M3.5 6.5c5.5-3 11.5-3 17 0L12 21.5z"/><circle cx="10" cy="9.5" r="1.2"/><circle cx="14" cy="11" r="1.2"/><circle cx="12" cy="15" r="1"/>'],
  cooking: ["Chef hat (cooking)", '<path d="M7 14a4 4 0 0 1-1-7.8 4 4 0 0 1 6-2.2 4 4 0 0 1 6 2.2 4 4 0 0 1-1 7.8M7 14v6h10v-6M7 17h10"/>'],
  pool: ["Pool float", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M14.47 9.53l3.89-3.89M9.53 9.53L5.64 5.64M9.53 14.47l-3.89 3.89M14.47 14.47l3.89 3.89"/>'],
  dinner: ["Wine glass (dinner)", '<path d="M8 3h8v5a4 4 0 0 1-8 0zM12 12v8M8.5 21h7"/>'],
  rings: ["Rings (wedding)", '<circle cx="9" cy="15" r="5"/><circle cx="15" cy="15" r="5"/><path d="M7.5 3.5h3l1 1.5-2.5 3-2.5-3z"/>'],
  coffee: ["Coffee cup (brunch)", '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/>'],
  cocktail: ["Cocktail glass", '<path d="M4 4h16l-8 9zM12 13v7M8 21h8"/>'],
  music: ["Music (dancing)", '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'],
  cake: ["Cake", '<path d="M4 20h16M5 20v-7h14v7M5 16c2 1.5 3 1.5 5 0s3-1.5 5 0 3 1.5 4 .5M12 13V9M12 4c1 1 1 2 0 3-1-1-1-2 0-3"/>'],
  camera: ["Camera (photos)", '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'],
  bus: ["Shuttle bus", '<path d="M5 5h14v12H5zM5 11h14"/><circle cx="8.5" cy="19.5" r="1.3"/><circle cx="15.5" cy="19.5" r="1.3"/>'],
  plane: ["Paper plane (travel)", '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'],
  sun: ["Sun", '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'],
  heart: ["Heart", '<path d="M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z"/>'],
};
export const ICON_KEYS = Object.keys(ICONS);
// Words in an event's name that pick an icon when none is chosen, first match wins.
const GUESS = [[/pizza/, "pizza"], [/check[ -]?in|arriv/, "calendar"], [/cook/, "cooking"], [/pool|swim/, "pool"], [/wedding|ceremony|vows/, "rings"],
  [/brunch|breakfast|coffee/, "coffee"], [/dinner|supper|lunch/, "plate"], [/cocktail|drinks|aperitivo|toast/, "cocktail"], [/cake/, "cake"],
  [/photo/, "camera"], [/shuttle|bus|transfer/, "bus"], [/depart|flight|farewell/, "plane"], [/party|dance|music|reception/, "music"]];
// The icon key to show for an event: its chosen one, none for "none", else a guess from the name (null when nothing fits).
export function iconFor(e) {
  if (e.icon === "none") return null;
  if (ICONS[e.icon]) return e.icon;
  const name = String(e.name || "").toLowerCase();
  return GUESS.find(([re]) => re.test(name))?.[1] ?? null;
}
// The inline SVG for an icon key, or "" for none. Decorative: hidden from screen readers.
export const iconSvg = key => ICONS[key] ? `<svg class="event-icon" viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[key][1]}</svg>` : "";
