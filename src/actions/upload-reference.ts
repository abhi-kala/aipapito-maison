"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { uploadReferenceBlob, signedUrl } from "@/lib/storage";

const Input = z.object({
  kind: z.enum(["face", "body", "product", "scene", "style", "inspiration"]),
  filename: z.string().min(1).max(200),
  file: z.instanceof(File),
});

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function uploadReference(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { userId } = await ensureMemberAndClient();
  if (parsed.file.size > MAX_BYTES) throw new Error("file too large (max 10MB)");
  if (!ALLOWED.has(parsed.file.type)) throw new Error(`unsupported type: ${parsed.file.type}`);

  const safeName = parsed.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = await uploadReferenceBlob(
    userId,
    `${parsed.kind}/${Date.now()}-${safeName}`,
    parsed.file,
  );
  const url = await signedUrl("campaign-references", path);
  return { path, url };
}
