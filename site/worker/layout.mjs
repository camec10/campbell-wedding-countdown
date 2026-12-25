// Page shell shared by the static build (site/build.mjs) and the RSVP Worker (server-rendered RSVP pages).
// Pure: no file access, so the Worker can bundle it.
import { esc, INDEXABLE_ROBOTS } from "./security.mjs";
import { PAGES, SITE_TITLE, FRONT_DESCRIPTION, SITE_URL, FOOTER, MENU_NAME, MENU_DATES, MENU_PLACE } from "../pages.mjs";

// esc() lives in security.mjs; re-exported so pages keep importing it from here.
export { esc };

// The page shell: header, nav, main content and footer around a page body.
export function layout({ title, body, current = null, scripts = [], bare = false, admin = false, indexable = false }) {
  const nav = PAGES.map(p =>
    `<li><a href="${p.path}"${p.path === current ? ' aria-current="page"' : ""}>${esc(p.nav)}</a></li>`).join("\n      ");
  const heading = title === "Home" ? esc(SITE_TITLE) : `${esc(title)}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${indexable ? `<meta name="robots" content="${esc(INDEXABLE_ROBOTS)}">
<meta name="description" content="${esc(FRONT_DESCRIPTION)}">
<link rel="canonical" href="${esc(SITE_URL)}/">
<meta property="og:title" content="${esc(SITE_TITLE)}">
<meta property="og:description" content="${esc(FRONT_DESCRIPTION)}">
<meta property="og:url" content="${esc(SITE_URL)}/">` : `<meta name="robots" content="noindex, nofollow">`}
<title>${title === "Home" || indexable ? esc(SITE_TITLE) : `${esc(title)} · ${esc(SITE_TITLE)}`}</title>
<link rel="preload" href="/fonts/pinyon-script-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" type="image/png" sizes="192x192" href="/api/crest-icon">
<link rel="apple-touch-icon" href="/api/crest-icon?solid=1">
<link rel="stylesheet" href="/style.css">
<script src="/js-flag.js"></script>
</head>
<body${admin ? ' class="admin-page"' : ""}>
<header class="site-header">
  ${bare || title === "Home" ? `<a class="site-title" href="/">${esc(SITE_TITLE)}</a>` : "<!--photos:crest-->"}
  ${bare ? "" : `<button class="menu-button" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu"><span class="menu-bars" aria-hidden="true"></span></button>
  <nav id="site-nav" aria-label="Main">
    <button class="menu-close" type="button" aria-label="Close menu"><span aria-hidden="true">&times;</span></button>
    <!--photos:menu-crest-->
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
