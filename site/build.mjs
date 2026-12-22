// Builds the static site into site/dist (no dependencies). Usage: node site/build.mjs [outDir]
import { mkdirSync, writeFileSync, cpSync, rmSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES } from "./pages.mjs";
import { layout } from "./worker/layout.mjs";
import { lookupStep } from "./worker/rsvp-views.mjs";
import * as content from "./content/index.mjs";
import * as view from "./render.mjs";
import { eventIcs } from "./ics.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// The body of each static page, from content (WS-PG-9).
const BODIES = { "/": view.home, "/schedule": view.schedule, "/accommodation": view.accommodation, "/wedding-party": view.weddingParty,
  "/attire": view.attire, "/things-to-do": view.thingsToDo, "/faqs": view.faqs };
const SCRIPTS = { "/": ["/countdown.js", "/carousel.js"], "/faqs": ["/faqs.js"] };

export function build(out = join(here, "dist"), c = content) {
  out = resolve(out);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const put = (rel, text) => { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text); };

  for (const p of PAGES) put(p.file, p.path === "/rsvp"
    ? layout({ title: p.title, current: p.path, body: lookupStep(), scripts: ["/rsvp.js"] })
    : layout({ title: p.title, current: p.path, body: BODIES[p.path](c), scripts: SCRIPTS[p.path] || [] }));
  for (const day of c.EVENTS) for (const e of day.items) put(`calendar/${e.id}.ics`, eventIcs(e));
  put("404.html", layout({ title: "Page not found", body:
    `<h1 class="page-title">Page not found</h1>\n<p class="coming">We couldn’t find that page.</p>\n<p class="coming"><a class="button" href="/">Back to Home</a></p>` }));
  // robots.txt must NOT disallow: a crawler blocked there never fetches a page, so it never sees noindex (WS-INV-8).
  put("robots.txt", "User-agent: *\nAllow: /\n");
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
  put("rsvp.js", readFileSync(join(here, "src/rsvp.js"), "utf8"));
  put("countdown.js", readFileSync(join(here, "src/countdown.js"), "utf8"));
  put("carousel.js", readFileSync(join(here, "src/carousel.js"), "utf8"));
  put("faqs.js", readFileSync(join(here, "src/faqs.js"), "utf8"));
  put("menu.js", readFileSync(join(here, "src/menu.js"), "utf8"));
  cpSync(join(here, "fonts"), join(out, "fonts"), { recursive: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`built ${build(process.argv[2])}`);
