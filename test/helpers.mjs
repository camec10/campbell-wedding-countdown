// Shared test helpers: an in-memory D1 look-alike built from the real migrations (made-up data only).
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// An in-memory database with every migration applied, wrapped in the small D1 API the Worker uses.
export function makeDb() {
  const sql = new DatabaseSync(":memory:");
  const dir = new URL("../site/worker/migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) sql.exec(readFileSync(new URL(f, dir), "utf8"));
  sql.exec("PRAGMA foreign_keys = ON");
  return { sql, prepare: q => { const st = sql.prepare(q); let args = [];
    const api = { bind: (...a) => { args = a; return api; }, all: async () => ({ results: st.all(...args) }), run: async () => { st.run(...args); return { success: true }; } };
    return api; },
    batch: async list => { sql.exec("BEGIN"); try { for (const s of list) await s.run(); sql.exec("COMMIT"); } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
}

// Makes an RSA key pair and a signer that issues Cloudflare-Access-style tokens, plus the matching key list.
export async function makeAccess({ team = "wedding-test.cloudflareaccess.com", aud = "aud-123" } = {}) {
  const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
  const b64 = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
  // Signs a token; `claims` override the defaults, `header` overrides the header.
  const sign = async (claims = {}, header = {}, key = pair.privateKey, now = 1_800_000_000) => {
    const h = b64({ alg: "RS256", kid: "k1", typ: "JWT", ...header });
    const c = b64({ iss: `https://${team}`, aud: [aud], email: "admin1@example.com", exp: now + 3600, iat: now, ...claims });
    const sig = Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${h}.${c}`))).toString("base64url");
    return `${h}.${c}.${sig}`;
  };
  return { sign, deps: { fetchJwks: async () => [jwk] }, privateKey: pair.privateKey,
    env: { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: aud, ADMIN_EMAILS: "Admin1@example.com, admin2@example.com" } };
}
