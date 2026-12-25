// The pages, in nav order (WS-PG-1). Each page's real content arrives in a later step
// (WS-PG-9: plain content files); until then every page is a placeholder under its heading.
export const SITE_TITLE = "The Campbell Wedding";
// The small header at the top of the open mobile menu (WS-LK-4).
export const MENU_NAME = "The Campbell Wedding";
export const MENU_DATES = "July 12 – 15, 2027";
export const MENU_PLACE = "Tuscany, Italy";
// The one page search engines may list: the passcode page at "/" (WS-INV-8). Names, month and place only, nothing private.
export const SITE_URL = "https://thecampbellwedding2027.com";
export const FRONT_DESCRIPTION = "The wedding website of Jenna and Cameron: July 2027 in Tuscany, Italy. Guests, please enter the passcode from your invitation.";
// robots.txt (WS-INV-8). Search engines may read "/" (the passcode page); /api/ is kept off their lists except the small site icon (shown beside the search result) and the crest picture on the passcode page, which Google must be able to fetch to draw that page. AI, scraping and SEO-tool
// crawlers are asked to stay out of everything. A Disallow hides a page's noindex from a crawler, which is fine for these: they are not
// search engines, and every page they could reach behind the passcode is noindex anyway.
const BLOCKED_BOTS = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "Claude-SearchBot", "anthropic-ai", "Google-Extended",
  "Applebot-Extended", "CCBot", "PerplexityBot", "Perplexity-User", "Bytespider", "Amazonbot", "meta-externalagent", "FacebookBot", "cohere-ai",
  "Diffbot", "ImagesiftBot", "Omgilibot", "Timpibot", "DuckAssistBot", "YouBot", "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "PetalBot",
  "BLEXBot", "DataForSeoBot", "SeznamBot", "Scrapy"];
export const ROBOTS_TXT = `${BLOCKED_BOTS.map(b => `User-agent: ${b}`).join("\n")}\nDisallow: /\n\nUser-agent: *\nAllow: /\nAllow: /api/crest-icon\nAllow: /api/crest$\nDisallow: /api/\nCrawl-delay: 10\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
export const FOOTER = "The Campbell Wedding";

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
  { path: "/vendors", file: "vendors/index.html", nav: "Vendors", title: "Vendors" },
  { path: "/faqs", file: "faqs/index.html", nav: "FAQs", title: "FAQs" },
];

// The pages for a switch setting; PAGES is the live list.
export const pagesFor = show => ALL_PAGES.filter(p => show || p.path !== "/wedding-party");
export const PAGES = pagesFor(SHOW_WEDDING_PARTY);
