// Attack-matrix tests for the whole Worker (WS-GT-1, WS-SC-1, WS-SC-4): every address against every kind of missing,
// forged, expired or wrong credential, plus address tricks. Made-up data only. The existing gate and admin tests check
// each rule once; this file tries all addresses and all bad credentials together so a new route cannot slip past.
import test from "node:test";
import assert from "node:assert/strict";
import { handleSite } from "../site/worker/index.mjs";
import { savePasscode, guestCookie, isOpenPath } from "../site/worker/gate.mjs";
import { cookieFor } from "../site/worker/security.mjs";
import { makeDb, makeAccess, seedParty } from "./helpers.mjs";

const ORIGIN = "https://wedding.test";
const NOW = 1_800_000_000;
const SALT = "salt";

async function setup() {
  const access = await makeAccess();
  const db = makeDb();
  await savePasscode(db, "Tuscan Sun 27", NOW);
  seedParty(db, "p1", [{ name: "Test Guest" }], { email: "guest@example.com" });
  const asked = [];
  const env = { DB: db, VISITOR_SALT: SALT, PHOTOS: { get: async () => null, put: async () => {}, delete: async () => {} },
    ...access.env };
  // The stand-in for the static files: it records every address it is asked for, so "nothing was served" is a real check.
  const deps = { ...access.deps, origin: async r => { asked.push(new URL(r.url).pathname); return new Response("<h1>asset</h1>", { status: 200, headers: { "content-type": "text/html" } }); } };
  const call = (path, { method = "GET", cookie, headers = {}, body } = {}) => handleSite(new Request(ORIGIN + path, { method, body,
    headers: { ...(cookie ? { cookie } : {}), ...headers } }), env, NOW, deps);
  return { env, db, asked, call, access, token: await access.sign({}, {}, access.privateKey, NOW) };
}

// Every address the Worker knows, as [method, path]. A new route added to the Worker should be added here.
const ADMIN = ["/api/admin", "/api/admin/parties", "/api/admin/parties.xlsx", "/api/admin/settings", "/api/admin/details", "/api/admin/details/prompt",
  "/api/admin/details/import", "/api/admin/details/import/preview", "/api/admin/details/story", "/api/admin/passcode", "/api/admin/emails", "/api/admin/emails/test",
  "/api/admin/parties/delete", "/api/admin/parties/reopen", "/api/admin/parties/resend", "/api/admin/sign-out", "/api/admin/admin.js", "/api/admin/photos"];
const GUEST = ["/", "/schedule", "/rsvp", "/faqs", "/vendors", "/api/rsvp", "/api/rsvp/new", "/api/rsvp/edit", "/api/rsvp/forget", "/api/lookup", "/api/site-settings",
  "/api/photos", "/api/photos/" + "a".repeat(32) + ".jpg", "/api/frame", "/anything-else", "/menu.js", "/rsvp.js"];

test("matrix: no admin address answers without a valid Access token, whatever the method", async () => {
  const s = await setup();
  const forged = async (claims = {}, header = {}) => s.access.sign(claims, header);
  const noneAlg = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ iss: `https://wedding-test.cloudflareaccess.com`, aud: ["aud-123"], email: "admin1@example.com", exp: NOW + 3600 })).toString("base64url")}.`;
  const tokens = {
    missing: undefined, garbage: "not.a.token", noneAlg,
    hs256: await forged({}, { alg: "HS256" }),
    wrongAud: await forged({ aud: ["other"] }), wrongIss: await forged({ iss: "https://evil.example" }),
    expired: await forged({ exp: NOW - 1 }), notYet: await forged({ nbf: NOW + 3600 }), notAdmin: await forged({ email: "stranger@example.com" }),
    noEmail: await forged({ email: undefined }), unknownKey: await forged({}, { kid: "other" }),
  };
  // A token signed by a different key, with the right claims.
  const other = await makeAccess();
  tokens.otherKey = await other.sign();
  for (const [kind, token] of Object.entries(tokens)) {
    for (const method of ["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"]) {
      for (const path of ADMIN) {
        const headers = { ...(token ? { "cf-access-jwt-assertion": token } : {}), origin: ORIGIN, "content-type": "application/x-www-form-urlencoded" };
        // A valid guest cookie must not help either.
        const guest = `__Host-guest=${(await guestCookie(SALT, 1, NOW)).split(";")[0].slice("__Host-guest=".length)}`;
        const res = await s.call(path, { method, headers, cookie: guest, body: method === "GET" || method === "HEAD" ? undefined : "x=1" });
        assert.equal(res.status, 401, `${kind} ${method} ${path} answered ${res.status}`);
      }
    }
  }
  assert.deepEqual(s.asked, []);
});

test("matrix: no guest address answers without a good guest cookie (missing, forged, expired, old passcode version, party cookie only)", async () => {
  const s = await setup();
  const good = (await guestCookie(SALT, 1, NOW)).split(";")[0];
  const [name, value] = [good.slice(0, good.indexOf("=")), good.slice(good.indexOf("=") + 1)];
  const [v, exp, sig] = value.split(".");
  const flip = x => x.slice(0, -1) + (x.endsWith("A") ? "B" : "A");
  const cookies = {
    missing: undefined, empty: `${name}=`, junk: `${name}=junk`,
    badSig: `${name}=${v}.${exp}.${flip(sig)}`, noSig: `${name}=${v}.${exp}.`, extraPart: `${name}=${value}.x`,
    longerExpiry: `${name}=${v}.${Number(exp) + 99999}.${sig}`, otherVersion: `${name}=2.${exp}.${sig}`,
    expired: (await guestCookie(SALT, 1, NOW - 90 * 86400 - 10)).split(";")[0],
    otherSalt: (await guestCookie("another-salt", 1, NOW)).split(";")[0],
    wrongName: `guest=${value}`, partyCookieOnly: (await cookieFor(SALT, "p1", NOW)).split(";")[0],
  };
  for (const [kind, cookie] of Object.entries(cookies)) {
    for (const path of GUEST) {
      for (const method of ["GET", "POST"]) {
        const res = await s.call(path, { method, cookie, headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded" }, body: method === "POST" ? "x=1" : undefined });
        assert.ok(res.status === 303 || res.status === 401 || (path === "/" && res.status === 200 && /name="passcode"/.test(await res.clone().text())),
          `${kind} ${method} ${path} answered ${res.status}`);
        if (res.status === 200) assert.doesNotMatch(await res.text(), /<h1>asset<\/h1>/);
      }
    }
  }
  assert.deepEqual(s.asked, [], "no file was fetched for a visitor without a good cookie");
});

test("matrix: address tricks do not reach a static file or the admin without the credential", async () => {
  const s = await setup();
  const tricks = ["//schedule", "//api/admin/parties", "/./schedule", "/fonts/../schedule", "/fonts/%2e%2e/schedule", "/unlock/../schedule", "/%2e%2e/schedule",
    "/schedule/", "/schedule//", "/SCHEDULE", "/Schedule", "/schedule%00", "/schedule%20", "/schedule;x", "/schedule?x=/unlock", "/schedule#/unlock",
    "/API/admin/parties", "/api/ADMIN/parties", "/api/admin%2fparties", "/api/admin/parties%2f", "/api/admin/..%2fparties", "/api/%61dmin/parties",
    "/api/admin/parties/.", "/api/admin/./parties", "/api/admin/x/../parties", "/style.css/../schedule", "/js-flag.js/x", "/unlock%2f..%2fschedule", "/fonts/a/../../schedule"];
  for (const p of tricks) {
    const res = await s.call(p);
    const text = await res.clone().text();
    assert.doesNotMatch(text, /<h1>asset<\/h1>/, `${p} served a file`);
    assert.ok([303, 401, 404, 400].includes(res.status) || (res.status === 200 && /name="passcode"/.test(text)), `${p} answered ${res.status}`);
    const admin = await s.call(p, { headers: { "cf-access-jwt-assertion": "bad" } });
    assert.notEqual(admin.status, 200, `${p} with a bad token`);
  }
  assert.deepEqual(s.asked, []);
  // Open paths stay exact: no prefix or suffix matching beyond the fonts folder.
  for (const p of ["/style.css/x", "/unlockx", "/api/unlock/x", "/api/crestx", "/robots.txt/x", "/fonts"]) assert.ok(!isOpenPath(p), p);
});

test("matrix: a request that changes anything must come from the site, even with every credential", async () => {
  const s = await setup();
  const guest = (await guestCookie(SALT, 1, NOW)).split(";")[0];
  const admin = { "cf-access-jwt-assertion": s.token };
  const writes = ["/api/rsvp", "/api/rsvp/new", "/api/rsvp/edit", "/api/rsvp/forget", "/api/lookup", "/api/admin/settings", "/api/admin/passcode", "/api/admin/parties/delete",
    "/api/admin/parties/reopen", "/api/admin/parties/resend", "/api/admin/emails", "/api/admin/emails/test", "/api/admin/details/story", "/api/admin/details/import"];
  const bad = [{ origin: "https://evil.example" }, { origin: "null" }, { origin: ORIGIN + ".evil.example" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" },
    { "sec-fetch-site": "none" }, {}, { origin: ORIGIN, "sec-fetch-site": "cross-site" }];
  for (const path of writes) {
    for (const extra of bad) {
      for (const type of ["application/x-www-form-urlencoded", "application/json"]) {
        const res = await s.call(path, { method: "POST", cookie: guest, body: type === "application/json" ? "{}" : "x=1", headers: { ...admin, "content-type": type, ...extra } });
        assert.ok([403, 401, 405].includes(res.status), `${path} ${JSON.stringify(extra)} ${type} answered ${res.status}`);
      }
    }
    // Wrong body types are refused too, even from the site.
    for (const type of ["text/plain", "multipart/form-data; boundary=x", "application/xml", ""]) {
      const res = await s.call(path, { method: "POST", cookie: guest, body: "x=1", headers: { ...admin, origin: ORIGIN, ...(type ? { "content-type": type } : {}) } });
      assert.ok(res.status >= 400 && res.status < 500, `${path} body type "${type}" answered ${res.status}`);
    }
  }
});

test("matrix: every response carries the security headers and no guest cookie value is ever echoed", async () => {
  const s = await setup();
  const guest = (await guestCookie(SALT, 1, NOW)).split(";")[0];
  for (const path of [...GUEST, ...ADMIN, "/unlock", "/api/unlock", "/api/crest"]) {
    for (const cookie of [undefined, guest]) {
      const res = await s.call(path, { cookie, headers: { "cf-access-jwt-assertion": s.token } });
      for (const h of ["content-security-policy", "strict-transport-security", "x-content-type-options"]) assert.ok(res.headers.get(h), `${path} lacks ${h}`);
      assert.doesNotMatch(await res.text(), new RegExp(guest.split("=")[1].replace(/\./g, "\\.")), `${path} echoed the cookie`);
    }
  }
});

test("matrix: positive controls, so the tests above cannot pass by everything being closed", async () => {
  const s = await setup();
  const guest = (await guestCookie(SALT, 1, NOW)).split(";")[0];
  assert.equal((await s.call("/menu.js", { cookie: guest })).status, 200, "a good guest cookie reaches a static file");
  assert.deepEqual(s.asked, ["/menu.js"]);
  assert.equal((await s.call("/schedule", { cookie: guest })).status, 200, "and a page the Worker builds");
  for (const path of ["/api/admin/parties", "/api/admin/settings", "/api/admin/details", "/api/admin/emails", "/api/admin/passcode"])
    assert.equal((await s.call(path, { headers: { "cf-access-jwt-assertion": s.token } })).status, 200, path);
  assert.equal((await s.call("/unlock")).status, 200);
});
