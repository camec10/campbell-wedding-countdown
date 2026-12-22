// Page shell shared by the static build (site/build.mjs) and the RSVP Worker (server-rendered RSVP pages).
// Pure: no file access, so the Worker can bundle it.
import { PAGES, SITE_TITLE, FOOTER, MENU_NAME, MENU_DATES, MENU_PLACE } from "../pages.mjs";

// Escapes text so it shows literally in HTML, including inside attributes.
export const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

// The page shell: header, nav, main content and footer around a page body.
export function layout({ title, body, current = null, scripts = [], bare = false }) {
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
<link rel="preload" href="/fonts/pinyon-script-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/theme.css">
<script src="/js-flag.js"></script>
</head>
<body>
<header class="site-header">
  ${bare || title === "Home" ? `<a class="site-title" href="/">${esc(SITE_TITLE)}</a>` : "<!--photos:crest-->"}
  ${bare ? "" : `<button class="menu-button" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu"><span class="menu-bars" aria-hidden="true"></span></button>
  <nav id="site-nav" aria-label="Main">
    <button class="menu-close" type="button" aria-label="Close menu"><span aria-hidden="true">&times;</span></button>
    <div class="menu-head"><p class="menu-name">${esc(MENU_NAME)}</p><p>${esc(MENU_DATES)}</p><p>${esc(MENU_PLACE)}</p></div>
    <ul>
      ${nav}
    </ul>
  </nav>`}
</header>
<main>
${body}
</main>
<footer class="site-footer">${bare ? `<p>${esc(FOOTER)}</p>` : "<!--photos:monogram-->"}</footer>
${bare ? "" : `<script src="/menu.js" defer></script>`}${scripts.map(s => `\n<script src="${esc(s)}" defer></script>`).join("")}
</body>
</html>
`;
}
