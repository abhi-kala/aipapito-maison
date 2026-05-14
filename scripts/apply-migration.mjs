// Apply a SQL migration via the Supabase Management API.
// Uses SUPABASE_ACCESS_TOKEN from .env.local.
//
// Usage:  node scripts/apply-migration.mjs supabase/migrations/0001_initial.sql

import { readFileSync } from "node:fs";
import path from "node:path";

const envPath = path.join(process.cwd(), ".env.local");
const env = Object.fromEntries(
  readFileSync(envPath, "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);

const token = env.SUPABASE_ACCESS_TOKEN;
const url = env.NEXT_PUBLIC_SUPABASE_URL;
if (!token || !url) {
  console.error("Need SUPABASE_ACCESS_TOKEN and NEXT_PUBLIC_SUPABASE_URL in .env.local");
  process.exit(1);
}
const ref = new URL(url).hostname.split(".")[0];

const migrationPath = process.argv[2];
if (!migrationPath) {
  console.error("Usage: node scripts/apply-migration.mjs <path/to/file.sql>");
  process.exit(1);
}
const sql = readFileSync(migrationPath, "utf8");

console.log(`Applying ${migrationPath} to project ${ref} (${sql.length} bytes)...`);

const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query: sql }),
});

const body = await res.text();
if (!res.ok) {
  console.error(`HTTP ${res.status}: ${body}`);
  process.exit(1);
}
console.log("OK:", body.length < 400 ? body : `${body.slice(0, 400)}...(truncated)`);
