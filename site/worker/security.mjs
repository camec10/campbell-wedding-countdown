// Request and response safety for the RSVP Worker (WS-SC-2, WS-SC-4, WS-RS-7).

// Same policy as the static pages' _headers file (site/build.mjs).
export const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-robots-tag": "noindex, nofollow",
  "cache-control": "no-store",
};

// What the one public page (the passcode page at "/") tells search engines: list it, but keep no cached copy, no pictures, no
// following of links and no use for AI training (WS-INV-8). Every other response keeps "noindex, nofollow".
export const INDEXABLE_ROBOTS = "index, nofollow, noarchive, noimageindex, noai, noimageai";

// A request that changes anything must come from the site itself (WS-SC-4): Origin or Sec-Fetch-Site
// has to say so (browsers always send them on a POST), and the body must be JSON or a plain form.
export function fromSite(request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin && !fetchSite) return false;
  if (origin) { try { if (new URL(origin).origin !== url.origin) return false; } catch { return false; } }
  if (fetchSite && fetchSite !== "same-origin") return false;
  return true;
}

// Says whether the request body is JSON or a plain form (anything else returns null).
export function bodyKind(request) {
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type === "application/json") return "json";
  if (type === "application/x-www-form-urlencoded") return "form";
  return null;
}

// Reads a small body (at most `max` characters, 20,000 unless told otherwise) as JSON or form fields. Returns null when it cannot.
export async function readBody(request, kind = bodyKind(request), max = 20000) {
  if (!kind) return null;
  const text = await request.text();
  if (text.length > max) return null;
  try {
    if (kind === "json") { const v = JSON.parse(text); return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
    return Object.fromEntries(new URLSearchParams(text));
  } catch { return null; }
}

// ---- The party cookie (WS-INV-6): signed, short-lived, HttpOnly, Secure, SameSite=Lax. ----
export const COOKIE = "__Host-rsvp";
export const COOKIE_SECONDS = 7200;
const enc = new TextEncoder();
// Bytes to URL-safe base64 text.
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// URL-safe base64 text back to bytes.
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

// The HMAC key for signing or checking the party cookie, derived from the Worker secret.
const key = (salt, usage) => crypto.subtle.importKey("raw", enc.encode(`rsvp-cookie|${salt}`), { name: "HMAC", hash: "SHA-256" }, false, [usage]);

// Builds the Set-Cookie value that remembers one party for two hours.
export async function cookieFor(salt, partyId, now) {
  const payload = `${b64(enc.encode(partyId))}.${now + COOKIE_SECONDS}`;
  const sig = b64(new Uint8Array(await crypto.subtle.sign("HMAC", await key(salt, "sign"), enc.encode(payload))));
  return `${COOKIE}=${payload}.${sig}; Path=/; Max-Age=${COOKIE_SECONDS}; Secure; HttpOnly; SameSite=Lax`;
}
// Builds the Set-Cookie value that removes the party cookie.
export const clearedCookie = () => `${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;

// Returns the party id from a valid cookie, or null for a missing, altered or expired one.
export async function partyFromCookie(request, salt, now) {
  const header = request.headers.get("cookie") || "";
  const raw = header.split(";").map(s => s.trim()).find(s => s.startsWith(`${COOKIE}=`));
  if (!raw) return null;
  const parts = raw.slice(COOKIE.length + 1).split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  try {
    if (!/^\d+$/.test(exp) || Number(exp) <= now) return null;
    const ok = await crypto.subtle.verify("HMAC", await key(salt, "verify"), unb64(sig), enc.encode(`${id}.${exp}`));
    return ok ? new TextDecoder().decode(unb64(id)) : null;
  } catch { return null; }
}

// Responses every route builds the same way, with the security headers (WS-SC-2): a JSON body and a 303 redirect.
export const jsonResponse = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", ...extra } });
export const redirectTo = (to, extra = {}) => new Response(null, { status: 303, headers: { ...SECURITY_HEADERS, location: to, ...extra } });

// Escapes text so it shows literally in HTML, including inside attributes.
export const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
