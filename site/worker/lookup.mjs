// Exact-match name lookup against D1 (WS-RS-1). `db` is a D1 binding (or anything with the same prepare/bind API).
import { normalizeName, MAX_NAME_LENGTH } from "./names.mjs";
import { decide, RETENTION_SECONDS } from "./rate-limit.mjs";

// Returns { found: true, party: { id, names } } when the name belongs to exactly one party, else { found: false }.
// No match and more than one party look the same, so the answer never reveals who is on the list.
export async function findParty(db, name) {
  const key = normalizeName(name);
  if (!key) return { found: false };
  const { results: hits } = await db.prepare(
    `SELECT party_id FROM guests WHERE name_key = ?1
     UNION
     SELECT g.party_id FROM guest_spellings s JOIN guests g ON g.id = s.guest_id WHERE s.spelling_key = ?1`
  ).bind(key).all();
  if (hits.length !== 1) return { found: false };
  const id = hits[0].party_id;
  const { results: rows } = await db.prepare(
    "SELECT name FROM guests WHERE party_id = ?1 ORDER BY position, id"
  ).bind(id).all();
  return { found: true, party: { id, names: rows.map(r => r.name) } };
}

// Rate-limited lookup. Returns { limited: true, retryAfter } or { limited: false, ...findParty result }.
export async function lookup(db, { name, visitor, now }) {
  await db.prepare("DELETE FROM lookup_attempts WHERE at <= ?1").bind(now - RETENTION_SECONDS).run();
  const [mine, site] = await Promise.all([
    db.prepare("SELECT at, ok FROM lookup_attempts WHERE visitor = ?1 AND at > ?2").bind(visitor, now - RETENTION_SECONDS).all(),
    db.prepare("SELECT at FROM lookup_attempts WHERE at > ?1").bind(now - 3600).all(),
  ]);
  const verdict = decide(mine.results, site.results, now);
  if (!verdict.allowed) return { limited: true, retryAfter: verdict.retryAfter };
  const result = await findParty(db, name);
  await db.prepare("INSERT INTO lookup_attempts (visitor, at, ok) VALUES (?1, ?2, ?3)").bind(visitor, now, result.found ? 1 : 0).run();
  return { limited: false, ...result };
}

export { MAX_NAME_LENGTH };
