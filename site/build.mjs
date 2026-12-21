// Builds the static site into site/dist (no dependencies). Usage: node site/build.mjs [outDir]
import { mkdirSync, writeFileSync, cpSync, rmSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES, SITE_TITLE, FOOTER } from "./pages.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function layout({ title, body, current = null, status = null }) {
  const nav = PAGES.map(p =>
    `<li><a href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}>${esc(p.nav)}</a></li>`).join("\n      ");
  const heading = title === "Home" ? esc(SITE_TITLE) : `${esc(title)}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title === "Home" ? esc(SITE_TITLE) : `${esc(title)} · ${esc(SITE_TITLE)}`}</title>
<link rel="preload" href="/fonts/great-vibes-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script src="/js-flag.js"></script>
</head>
<body>
<header class="site-header">
  <a class="site-title" href="/">${esc(SITE_TITLE)}</a>
  <button class="menu-button" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
  <nav id="site-nav" aria-label="Main">
    <ul>
      ${nav}
    </ul>
  </nav>
</header>
<main>
${body}
</main>
<footer class="site-footer"><p>${esc(FOOTER)}</p></footer>
<script src="/menu.js" defer></script>
</body>
</html>
`;
}

const placeholder = p => `<section class="hero-slot" aria-hidden="true"></section>
<h1 class="page-title">${esc(p.title)}</h1>
<p class="coming">This page is coming soon.</p>`;

export function build(out = join(here, "dist")) {
  out = resolve(out);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const put = (rel, text) => { mkdirSync(dirname(join(out, rel)), { recursive: true }); writeFileSync(join(out, rel), text); };

  for (const p of PAGES) put(p.file, layout({ title: p.title, current: p.path, body: placeholder(p) }));
  put("404.html", layout({ title: "Page not found", body:
    `<h1 class="page-title">Page not found</h1>\n<p class="coming">We couldn’t find that page.</p>\n<p class="coming"><a class="button" href="/">Back to Home</a></p>` }));
  put("robots.txt", "User-agent: *\nDisallow: /\n");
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
`);
  put("js-flag.js", 'document.documentElement.classList.add("js");\n');
  put("style.css", readFileSync(join(here, "src/style.css"), "utf8"));
  put("menu.js", readFileSync(join(here, "src/menu.js"), "utf8"));
  cpSync(join(here, "fonts"), join(out, "fonts"), { recursive: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`built ${build(process.argv[2])}`);
