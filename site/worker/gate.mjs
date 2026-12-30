// The guest passcode gate (WS-GT-1 to WS-GT-8). Pure helpers plus small D1 reads/writes; `db` is a D1 binding.
// The passcode is saved only as a salted hash in the `settings` table (keys passcode_hash, passcode_salt, passcode_version).
import { decide, RETENTION_SECONDS } from "./rate-limit.mjs";

export const GUEST_COOKIE = "__Host-guest";
export const GUEST_SECONDS = 90 * 86400;
export const PASSCODE_MIN = 4;
export const PASSCODE_MAX = 64;
// Unlock attempts: 10 a minute and 20 wrong ones an hour per visitor (then a one-hour pause). Site-wide, 600 wrong tries an hour
// slow everyone down to a reserve of 60 more tries an hour for visitors with no wrong tries of their own, so a flood of guesses
// can never shut every guest out for the whole hour (WS-GT-4).
export const UNLOCK_LIMITS = { perMinute: 10, failuresPerHour: 20, pauseSeconds: 3600, siteWidePerHour: 600, siteFailuresPerHour: 600, siteReservePerHour: 60 };

// The part of an address that identifies one visitor: the whole IPv4 address, or for IPv6 the first 64 bits (a visitor
// controls their whole /64, so rotating inside it must not give fresh tries).
export function addressGroup(ip) {
  if (typeof ip !== "string" || !ip.includes(":")) return ip || "unknown";
  const v4 = ip.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[2];
  const [head, tail = null] = ip.toLowerCase().split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const groups = tail === null ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `v6:${groups.slice(0, 4).map(g => g.padStart(4, "0")).join(":")}`;
}
const enc = new TextEncoder();
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");

// What the visitor typed, folded so case, accents and extra spaces do not matter.
export const normalizePasscode = s => typeof s === "string"
  ? s.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/\s+/gu, " ").trim() : "";

// Checks a new passcode; returns { passcode } (trimmed) or { error }.
export function validPasscode(input) {
  const p = typeof input === "string" ? input.trim() : "";
  if ([...p].length < PASSCODE_MIN || [...p].length > PASSCODE_MAX) return { error: `The passcode must be ${PASSCODE_MIN} to ${PASSCODE_MAX} characters.` };
  if (/[\u0000-\u001f\u007f]/.test(p)) return { error: "The passcode can’t contain control characters." };
  return { passcode: p };
}

// The salted hash of a passcode (hex).
export async function hashPasscode(passcode, salt) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(`passcode|${salt}|${normalizePasscode(passcode)}`)));
}
// Compares two hex strings in time that does not depend on where they differ.
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

// The saved gate: { set, hash, salt, version, changedAt }. `set` is false until the admin saves a passcode.
export async function loadGate(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key IN ('passcode_hash', 'passcode_salt', 'passcode_version', 'passcode_changed_at')").all();
  const m = new Map(results.map(r => [r.key, r.value]));
  return { set: Boolean(m.get("passcode_hash") && m.get("passcode_salt")), hash: m.get("passcode_hash") ?? "", salt: m.get("passcode_salt") ?? "",
    version: Number(m.get("passcode_version") ?? 0) || 0, changedAt: Number(m.get("passcode_changed_at") ?? 0) || 0 };
}

// Saves a new passcode (salted hash, a new version that signs every guest out). Returns { ok } or { error }.
export async function savePasscode(db, input, now) {
  const v = validPasscode(input);
  if (v.error) return v;
  const old = await loadGate(db);
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const put = (k, val) => db.prepare("INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(k, String(val));
  await db.batch([put("passcode_salt", salt), put("passcode_hash", await hashPasscode(v.passcode, salt)),
    put("passcode_version", old.version + 1), put("passcode_changed_at", now)]);
  return { ok: true };
}

// True when what the visitor typed is the saved passcode.
export async function passcodeMatches(gate, typed) {
  if (!gate.set || typeof typed !== "string" || typed.length > 200) return false;
  return same(await hashPasscode(typed, gate.salt), gate.hash);
}

// Rate-limited check. Returns { limited: true, retryAfter } or { limited: false, ok }.
export async function tryPasscode(db, gate, { typed, visitor, now }) {
  await db.prepare("DELETE FROM unlock_attempts WHERE at <= ?1").bind(now - RETENTION_SECONDS).run();
  const [mine, site] = await Promise.all([
    db.prepare("SELECT at, ok FROM unlock_attempts WHERE visitor = ?1 AND at > ?2").bind(visitor, now - RETENTION_SECONDS).all(),
    db.prepare("SELECT at, ok FROM unlock_attempts WHERE at > ?1").bind(now - 3600).all(),
  ]);
  const verdict = decide(mine.results, site.results, now, UNLOCK_LIMITS);
  if (!verdict.allowed) return { limited: true, retryAfter: verdict.retryAfter };
  const ok = await passcodeMatches(gate, typed);
  await db.prepare("INSERT INTO unlock_attempts (visitor, at, ok) VALUES (?1, ?2, ?3)").bind(visitor, now, ok ? 1 : 0).run();
  return { limited: false, ok };
}

// ---- The guest cookie: signed, HttpOnly, Secure, SameSite=Lax, tied to the passcode version. ----
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const key = (secret, usage) => crypto.subtle.importKey("raw", enc.encode(`guest-cookie|${secret}`), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
const sign = async (secret, payload) => b64(await crypto.subtle.sign("HMAC", await key(secret, "sign"), enc.encode(`guest|${payload}`)));

// The Set-Cookie value that lets a guest in until the passcode changes (at most 90 days).
export async function guestCookie(secret, version, now) {
  const payload = `${version}.${now + GUEST_SECONDS}`;
  return `${GUEST_COOKIE}=${payload}.${await sign(secret, payload)}; Path=/; Max-Age=${GUEST_SECONDS}; Secure; HttpOnly; SameSite=Lax`;
}

// True for a valid, unexpired cookie made for the current passcode version.
export async function guestAllowed(request, secret, version, now) {
  const raw = (request.headers.get("cookie") || "").split(";").map(s => s.trim()).find(s => s.startsWith(`${GUEST_COOKIE}=`));
  if (!raw) return false;
  const parts = raw.slice(GUEST_COOKIE.length + 1).split(".");
  if (parts.length !== 3) return false;
  const [v, exp, sig] = parts;
  if (!/^\d+$/.test(v) || !/^\d+$/.test(exp) || Number(v) !== version || Number(exp) <= now) return false;
  return same(await sign(secret, `${v}.${exp}`), sig);
}

// Addresses a visitor may open without the passcode: the unlock page and the files it needs.
export const isOpenPath = path => path === "/unlock" || path === "/api/unlock" || path === "/api/sign-out" || path === "/style.css" || path === "/js-flag.js" || path === "/countdown.js"
  || path === "/api/crest" || path === "/api/crest-icon" || path === "/robots.txt" || path === "/sitemap.xml" || path.startsWith("/fonts/");

// A safe place to go after unlocking: a path on this site, never another address.
export const LANDING = "/rsvp";   // where a guest lands after the passcode when no other page was asked for (Cameron, Dec 30)
export const safeNext = n => typeof n === "string" && /^\/(?!\/)[^\\\r\n]*$/.test(n) && !n.startsWith("/unlock") && n.length < 300 ? n : LANDING;

// The cookie that ends this browser's guest session (WS-GT-9).
export const clearedGuestCookie = () => `${GUEST_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
