// One-off: insert support@aipapito.com into the platform's members table.
// Reads service-role key from .env.local. Safe to re-run (uses upsert).
//
// Run with:  node scripts/seed-member.mjs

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

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const email = process.argv[2] ?? "support@aipapito.com";

const res = await fetch(`${url}/rest/v1/members`, {
  method: "POST",
  headers: {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=representation",
  },
  body: JSON.stringify({
    email,
    status: "active",
    tier: "enterprise",
    metadata: { role: "admin", seeded_by: "luxury-campaign-studio/scripts/seed-member.mjs" },
  }),
});

const body = await res.text();
if (!res.ok) {
  console.error(`HTTP ${res.status}: ${body}`);
  if (body.includes("relation") && body.includes("does not exist")) {
    console.error("\n→ The `members` table does not exist yet in this Supabase project.");
    console.error("  Apply projects/aipapito-platform/supabase/migrations/001_create_members.sql first.");
  }
  process.exit(1);
}

console.log("OK:", body);
