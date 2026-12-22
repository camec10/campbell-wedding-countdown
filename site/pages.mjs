// The eight pages, in nav order (WS-PG-1). Each page's real content arrives in a later step
// (WS-PG-9: plain content files); until then every page is a placeholder under its heading.
export const SITE_TITLE = "The Campbell Wedding";
// The small header at the top of the open mobile menu (WS-LK-4).
export const MENU_NAME = "The Campbell Wedding";
export const MENU_DATES = "July 12 – 15, 2027";
export const MENU_PLACE = "Tuscany, Italy";
export const FOOTER = "July 12–15, 2027 · Lucca, Tuscany, Italy";

// The one switch for the Wedding Party page (WS-PG-12). false: the page is out of the menu, not built or served, and its editor is
// hidden in the admin. Its code, content file and saved details stay. Set to true to bring it all back.
export const SHOW_WEDDING_PARTY = false;

const ALL_PAGES = [
  { path: "/", file: "index.html", nav: "Home", title: "Home" },
  { path: "/schedule", file: "schedule/index.html", nav: "Schedule", title: "Schedule" },
  { path: "/accommodation", file: "accommodation/index.html", nav: "Guest Accommodation", title: "Guest Accommodation" },
  { path: "/wedding-party", file: "wedding-party/index.html", nav: "Wedding Party", title: "Wedding Party" },
  { path: "/attire", file: "attire/index.html", nav: "Wedding Attire", title: "Wedding Attire" },
  { path: "/rsvp", file: "rsvp/index.html", nav: "RSVP", title: "RSVP" },
  { path: "/things-to-do", file: "things-to-do/index.html", nav: "Things To Do", title: "Things To Do" },
  { path: "/faqs", file: "faqs/index.html", nav: "FAQs", title: "FAQs" },
];

// The pages for a switch setting; PAGES is the live list.
export const pagesFor = show => ALL_PAGES.filter(p => show || p.path !== "/wedding-party");
export const PAGES = pagesFor(SHOW_WEDDING_PARTY);
