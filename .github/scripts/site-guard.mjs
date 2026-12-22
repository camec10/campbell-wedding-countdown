// Free CI check for WS-INV-3: nothing private in Git.
// Usage: node .github/scripts/site-guard.mjs   (checks every tracked file in the repository)
// Fails on: a guest-list or export file (CSV, XLSX, SQL dump, guest/RSVP JSON), a .env file,
// and, in text files under site/, a phone number, an email address or a line that looks like a token.
// Made-up data is allowed: emails on reserved domains (example.com, *.test, ...), phone numbers in the
// fictional 555-01xx range, and, under site/sample/ (the sample content set), guest-style file names.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SAMPLE = "site/sample/";
const TEXT_EXT = /\.(html?|css|m?js|json|md|txt|toml|ics|svg|xml|webmanifest|ya?ml|csv|tsv|sql|env)$/i;
const SKIP = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/;

// D1 migrations hold structure only (schema changes), so they may be .sql files; checkFiles rejects data rows in them.
export const isMigration = path => /^site\/worker\/migrations\/[^/]+\.sql$/.test(path);
const DATA_STATEMENT = /^\s*(insert|replace|copy|update|delete)\b|\bvalues\s*\(/i;

// Problems with a file's name or location. path: repo-relative, forward slashes.
export function checkName(path) {
  const base = path.split("/").pop();
  const out = [];
  if (/^\.env(\..*)?$/i.test(base) && !/\.(example|sample)$/i.test(base)) out.push(".env file");
  if (/\.(xlsx?|sqlite3?|db|sql|dump)$/i.test(base) && !isMigration(path)) out.push("spreadsheet, database or SQL dump");
  // WS-PH-1: website photos live in Cloudflare R2, never in Git (the widget's photo under assets/ is the one picture file). SVG is text, so icons stay allowed.
  if (path.startsWith("site/") && /\.(jpe?g|png|gif|webp|avif|heic|heif|tiff?|bmp)$/i.test(base)) out.push("image file (website photos live in Cloudflare R2, WS-PH-1)");
  if (!path.startsWith(SAMPLE)) {
    if (/\.(csv|tsv)$/i.test(base)) out.push("CSV/TSV export");
    if (/\.json$/i.test(base) && /(guest|rsvp|part(y|ies)|invit|export|dump|response)/i.test(base)) out.push("guest-list or RSVP JSON");
  }
  return out;
}

const RESERVED_DOMAIN = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/i;
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
const PHONE = [
  /(?<![\w+/])\+\d[\d\s().-]{7,}\d/g,
  /(?<![\d])\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?![\d])/g,
];
const TOKEN = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  /\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]{16,}\b/,
  /\bre_[A-Za-z0-9_]{20,}\b/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/,
  /\b[A-Za-z0-9_]*(token|secret|api[_-]?key|password|passwd)[A-Za-z0-9_]*["']?\s*[:=]\s*["'][A-Za-z0-9._~+/=-]{16,}["']/i,
];

// Problems in a text file's content: array of { line, kind }.
export function checkText(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    const n = i + 1;
    for (const m of line.matchAll(EMAIL)) if (!RESERVED_DOMAIN.test(m[1])) out.push({ line: n, kind: "email address" });
    for (const re of PHONE) for (const m of line.matchAll(re)) {
      const digits = m[0].replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) continue;
      if (/555[\s.-]?01\d\d$/.test(m[0].replace(/\s+$/, ""))) continue; // fictional range
      out.push({ line: n, kind: "phone number" });
    }
    if (TOKEN.some(re => re.test(line))) out.push({ line: n, kind: "token or secret" });
  });
  return out;
}

export function checkFiles(files, read) {
  const problems = [];
  for (const f of files) {
    for (const k of checkName(f)) problems.push(`${f}: ${k}`);
    if (f.startsWith("site/") && TEXT_EXT.test(f) && !SKIP.test(f)) {
      const text = read(f);
      if (text == null || text.includes("\0")) continue;
      for (const p of checkText(text)) problems.push(`${f}:${p.line}: ${p.kind}`);
      if (isMigration(f)) text.split("\n").forEach((line, i) => {
        if (DATA_STATEMENT.test(line.replace(/--.*$/, ""))) problems.push(`${f}:${i + 1}: data statement in a migration (guest data goes into D1 only)`);
      });
    }
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
  const problems = checkFiles(files, f => { try { return readFileSync(f, "utf8"); } catch { return null; } });
  if (problems.length) {
    console.log("::error::Private data may be in the repository (WS-INV-3). Guest data, contact lines and secrets live only in Cloudflare.");
    for (const p of problems) console.log(`  ${p}`);
    process.exit(1);
  }
  console.log(`OK: ${files.length} files checked, no guest-list files, phone numbers, emails or tokens in site/.`);
}
