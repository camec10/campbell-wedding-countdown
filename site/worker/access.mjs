// Admin sign-in check (WS-AD-1, WS-SC-1): the Worker verifies the Cloudflare Access token itself, so a request
// sent straight to the Worker's own address (skipping Access) is still refused.
// Worker secrets (never in Git): ACCESS_TEAM_DOMAIN (e.g. yourteam.cloudflareaccess.com), ACCESS_AUD (the Access
// application's "Application Audience (AUD) Tag") and ADMIN_EMAILS (comma-separated: Cameron's and Jenna's addresses).
const dec = new TextDecoder();
// URL-safe base64 text to bytes.
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
// Decodes one base64 JSON part of a token.
const part = s => JSON.parse(dec.decode(unb64(s)));

// The team domain without a scheme or trailing slash, or "" if it is not set.
export const teamDomain = env => String(env.ACCESS_TEAM_DOMAIN || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
// The allowed admin addresses, lower case.
export const adminEmails = env => String(env.ADMIN_EMAILS || "").split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
// True when all three Access settings are present; otherwise the admin stays closed (503).
export const accessConfigured = env => Boolean(teamDomain(env) && env.ACCESS_AUD && adminEmails(env).length);

let cache = { at: 0, keys: null };
// Fetches Cloudflare's public signing keys for this team (cached for an hour, re-read at most once a minute).
export async function fetchJwks(env, now) {
  if (cache.keys && now - cache.at < 3600) return cache.keys;
  if (cache.keys && now - cache.at < 60) return cache.keys;
  const res = await fetch(`https://${teamDomain(env)}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error("jwks");
  cache = { at: now, keys: (await res.json()).keys || [] };
  return cache.keys;
}

// Returns { email } for a valid Access token on this request, or null. Never throws.
// deps.fetchJwks lets tests supply keys. A token is valid when it is RS256-signed by a team key, issued by this
// team, made for this application, not expired, and carries an email on the admin list.
export async function verifyAccess(request, env, now, deps = {}) {
  try {
    if (!accessConfigured(env)) return null;
    const token = request.headers.get("cf-access-jwt-assertion");
    const bits = token ? token.split(".") : [];
    if (bits.length !== 3) return null;
    const header = part(bits[0]);
    const claims = part(bits[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return null;
    const keys = await (deps.fetchJwks || fetchJwks)(env, now);
    const jwk = keys.find(k => k.kid === header.kid && k.kty === "RSA");
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64(bits[2]), new TextEncoder().encode(`${bits[0]}.${bits[1]}`));
    if (!ok) return null;
    if (claims.iss !== `https://${teamDomain(env)}`) return null;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes(env.ACCESS_AUD)) return null;
    if (typeof claims.exp !== "number" || claims.exp <= now) return null;
    if (typeof claims.nbf === "number" && claims.nbf > now + 60) return null;
    const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
    return email && adminEmails(env).includes(email) ? { email } : null;
  } catch { return null; }
}
