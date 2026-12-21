// Cloudflare Worker entry for the RSVP service. This step: POST /api/lookup only (WS-RS-1, WS-RS-11).
// Bindings (see wrangler.toml): DB (D1) and the secret VISITOR_SALT. Nothing is written to logs.
import { lookup, MAX_NAME_LENGTH } from "./lookup.mjs";

const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });

async function visitorId(request, salt) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const data = new TextEncoder().encode(`${salt}|${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function handle(request, env, now = Math.floor(Date.now() / 1000)) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/lookup") return json({ error: "not_found" }, 404);
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
  if (!env.VISITOR_SALT) return json({ error: "unavailable" }, 503);

  let name;
  try { ({ name } = await request.json()); } catch { return json({ error: "bad_request" }, 400); }
  if (typeof name !== "string" || name.length > MAX_NAME_LENGTH) return json({ error: "bad_request" }, 400);

  const visitor = await visitorId(request, env.VISITOR_SALT);
  const result = await lookup(env.DB, { name, visitor, now });
  if (result.limited) return json({ error: "slow_down", retryAfter: result.retryAfter }, 429, { "retry-after": String(result.retryAfter) });
  return json(result.found ? { found: true, party: result.party } : { found: false });
}

export default { fetch: (request, env) => handle(request, env) };
