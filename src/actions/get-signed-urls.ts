"use server";

// Resolves storage paths to short-lived signed URLs for read access.
// Members can view + download via these even if their membership lapses.

import { z } from "zod";
import { requireSignedInServer } from "@/lib/tenant-sdk-next/server";
import { signedUrl } from "@/lib/storage";

const Input = z.object({
  bucket: z.enum(["campaign-references", "campaign-outputs"]),
  paths: z.array(z.string()).min(1).max(50),
  expiresInSec: z.number().int().min(60).max(86400).default(3600),
});

export async function getSignedUrls(input: z.input<typeof Input>) {
  await requireSignedInServer();
  const parsed = Input.parse(input);
  const out = await Promise.all(
    parsed.paths.map(async (p) => ({ path: p, url: await signedUrl(parsed.bucket, p, parsed.expiresInSec) })),
  );
  return out;
}
