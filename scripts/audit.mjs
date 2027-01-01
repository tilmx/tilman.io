// Fails only on high/critical findings that this change adds. Older findings must not
// block unrelated updates; Dependabot alerts and the monthly task report them.
// Usage: node scripts/audit.mjs <base-ref>
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2];
if (!base) throw new Error("usage: node scripts/audit.mjs <base-ref>");

function findings(cwd) {
  let out;
  try {
    out = execFileSync("npm", ["audit", "--omit=dev", "--json"], { cwd, encoding: "utf8", maxBuffer: 1e8 });
  } catch (error) {
    out = error.stdout; // npm audit exits 1 when it finds anything
  }
  const result = new Map();
  for (const [name, entry] of Object.entries(JSON.parse(out).vulnerabilities ?? {})) {
    for (const via of entry.via) {
      if (typeof via === "object" && ["high", "critical"].includes(via.severity)) {
        result.set(`${name} ${via.url}`, `${name}: ${via.title} (${via.url})`);
      }
    }
  }
  return result;
}

const baseDir = mkdtempSync(join(tmpdir(), "audit-base-"));
for (const file of ["package.json", "package-lock.json"]) {
  writeFileSync(join(baseDir, file), execFileSync("git", ["show", `${base}:${file}`]));
}

const before = findings(baseDir);
const after = findings(process.cwd());
const added = [...after].filter(([key]) => !before.has(key));
const kept = [...after].filter(([key]) => before.has(key));

if (kept.length) console.log(`::warning::${kept.length} high findings already exist on ${base}; they do not block this change.`);
for (const [, text] of kept) console.log(`  existing: ${text}`);
for (const [, text] of added) console.log(`::error::New: ${text}`);
console.log(`${added.length} new, ${kept.length} existing, ${before.size - kept.length} fixed`);
process.exit(added.length ? 1 : 0);
