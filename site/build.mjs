// Builds the static site into site/dist (no dependencies). Usage: node site/build.mjs [outDir]
import { mkdirSync, writeFileSync, cpSync, rmSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES, ROBOTS_TXT, SITE_URL } from "./pages.mjs";
import { layout } from "./worker/layout.mjs";
import { lookupStep } from "./worker/rsvp-views.mjs";
import * as content from "./content/index.mjs";
import * as view from "./render.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// The body of each static page, from content (WS-PG-9).
const BODIES = { "/": view.home, "/schedule": view.schedule, "/accommodation": view.accommodation, "/wedding-party": view.weddingParty,
  "/attire": view.attire, "/things-to-do": view.thingsToDo, "/vendors": view.vendors, "/faqs": view.faqs };
// The content each page is built from. The real content holds none of it (the Worker serves these pages from the admin details),
// so a page is only built when the content it is given has its part; tests build every page from the sample set.
const NEEDS = { "/": c => c.HOME?.loveStory, "/schedule": c => c.EVENTS, "/accommodation": c => c.ACCOMMODATION, "/wedding-party": c => c.WEDDING_PARTY,
  "/attire": c => c.ATTIRE, "/things-to-do": c => c.THINGS_TO_DO, "/vendors": c => c.VENDORS, "/faqs": c => c.FAQS };
const SCRIPTS = { "/": ["/countdown.js", "/carousel.js"], "/faqs": ["/faqs.js"], "/accommodation": ["/gallery.js"] };

export function build(out = join(here, "dist"), c = content) {
  out = resolve(out);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const put = (rel, text) => { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text); };

  // With the real content only the RSVP page is built here: the Worker serves every other page from the details saved in the admin page
  // (WS-AD-7, WS-AD-8), so no addresses, names or page text are in the repository (WS-INV-3).
  for (const p of PAGES.filter(p => p.path === "/rsvp" || NEEDS[p.path]?.(c))) put(p.file, p.path === "/rsvp"
    ? layout({ title: p.title, current: p.path, body: lookupStep() })
    : layout({ title: p.title, current: p.path, body: BODIES[p.path](c), scripts: SCRIPTS[p.path] || [] }));
  put("404.html", layout({ title: "Page not found", body:
    `<h1 class="page-title">Page not found</h1>\n<p class="coming">We couldn’t find that page.</p>\n<p class="coming"><a class="button" href="/">Back to Home</a></p>` }));
  put("robots.txt", ROBOTS_TXT);
  put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc></url>\n</urlset>\n`);
  put("_headers", `/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: same-origin
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/*.css
  Cache-Control: no-cache
/*.js
  Cache-Control: no-cache
`);
  put("js-flag.js", 'document.documentElement.classList.add("js");\n');
  put("style.css", readFileSync(join(here, "src/style.css"), "utf8"));
  put("countdown.js", readFileSync(join(here, "src/countdown.js"), "utf8"));
  put("carousel.js", readFileSync(join(here, "src/carousel.js"), "utf8"));
  put("gallery.js", readFileSync(join(here, "src/gallery.js"), "utf8"));
  put("faqs.js", readFileSync(join(here, "src/faqs.js"), "utf8"));
  put("menu.js", readFileSync(join(here, "src/menu.js"), "utf8"));
  cpSync(join(here, "fonts"), join(out, "fonts"), { recursive: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`built ${build(process.argv[2])}`);
