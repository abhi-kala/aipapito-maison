"use server";

// Removes a model's face + body card files from Supabase storage and marks
// the profile as cloud_offloaded. Caller (client) MUST have confirmed a local
// mirror exists first via the workspace folder.
//
// After offload:
// - face_reference_paths / body_reference_paths stay populated (point at the
//   now-deleted paths). They're used as the original filenames for local
//   re-upload at generation time.
// - metadata.cloud_offloaded = true. Server-side image generation looks at
//   this flag and refuses to read from Supabase; instead the client must
//   pass freshly uploaded paths via referenceOverrides.

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const Input = z.object({
  modelId: z.string().uuid(),
  hasLocalCopy: z.literal(true).describe("Client confirms the model is mirrored locally."),
});

export async function offloadModelToLocal(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  // Read current paths (RLS-scoped — user can only offload their own model).
  const { data: profile, error: pErr } = await supabase
    .from("model_profiles")
    .select("id, face_reference_paths, body_reference_paths, metadata")
    .eq("id", parsed.modelId)
    .single();
  if (pErr || !profile) throw new Error("model not found");

  const facePaths = (profile.face_reference_paths as string[]) ?? [];
  const bodyPaths = (profile.body_reference_paths as string[]) ?? [];

  // Service-role client for the actual delete (bypasses RLS on storage).
  const service = createSupabaseServiceClient();
  const all = [...facePaths, ...bodyPaths];
  if (all.length > 0) {
    const { error: rmErr } = await service.storage
      .from("campaign-references")
      .remove(all);
    if (rmErr) {
      // 'Object not found' is fine — already removed.
      const msg = rmErr.message?.toLowerCase() ?? "";
      if (!msg.includes("not found")) throw rmErr;
    }
  }

  const currentMeta =
    (profile.metadata as Record<string, unknown> | null) ?? {};
  const nextMeta = {
    ...currentMeta,
    cloud_offloaded: true,
    offloaded_at: new Date().toISOString(),
  };

  const { error: uErr } = await supabase
    .from("model_profiles")
    .update({ metadata: nextMeta })
    .eq("id", parsed.modelId)
    .eq("user_id", userId);
  if (uErr) throw uErr;

  return { ok: true, deletedFiles: all.length };
}
