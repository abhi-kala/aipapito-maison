"use server";

// Accepts a card blob from the client, uploads it to a TEMP path in the
// campaign-references bucket, and returns the path. Used at generation time
// for cloud-offloaded models: the client reads from local FS and pushes the
// bytes back up just-in-time so Replicate has a fetchable URL.
//
// Caller should pass `temp: true` when this is for a transient generation
// upload (will be auto-cleaned after the generation completes).

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { uploadReferenceBlob, signedUrl } from "@/lib/storage";

const Input = z.object({
  kind: z.enum(["face", "body"]),
  filename: z.string().min(1).max(200),
  file: z.instanceof(File),
});

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function reuploadCardForGeneration(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { userId } = await ensureMemberAndClient();
  if (parsed.file.size > MAX_BYTES) throw new Error("file too large (max 10MB)");
  if (!ALLOWED.has(parsed.file.type)) throw new Error(`unsupported type: ${parsed.file.type}`);

  const safeName = parsed.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = await uploadReferenceBlob(
    userId,
    `temp/${parsed.kind}/${Date.now()}-${safeName}`,
    parsed.file,
  );
  const url = await signedUrl("campaign-references", path);
  return { path, url };
}
