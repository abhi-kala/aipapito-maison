"use server";

// Hard-deletes a campaign. Removes:
// 1. All campaign-outputs storage objects under <userId>/<campaignId>/
// 2. Product + scene reference paths in campaign-references (per-generation)
// 3. The campaign row itself — cascade removes generations, generated_images,
//    generated_videos, chat_messages.
//
// Local folder cleanup is the client's job (File System Access API) using
// the returned local_folder_slug.
//
// Face / body reference images for model_profiles are NOT touched — those
// belong to the model, not the campaign.

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const Input = z.object({ campaignId: z.string().uuid() });

export async function deleteCampaign(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  // 1. Confirm ownership + capture the local slug for the caller.
  const { data: campaign, error: cErr } = await supabase
    .from("campaigns")
    .select("id, local_folder_slug")
    .eq("id", parsed.campaignId)
    .single();
  if (cErr || !campaign) throw new Error("campaign not found");

  // 2. Service-role for bulk storage operations (RLS would deny .list()).
  const service = createSupabaseServiceClient();
  const prefix = `${userId}/${parsed.campaignId}`;
  const { data: objects } = await service.storage
    .from("campaign-outputs")
    .list(prefix, { limit: 1000 });
  const outputPaths = (objects ?? []).map((o) => `${prefix}/${o.name}`);
  if (outputPaths.length > 0) {
    await service.storage.from("campaign-outputs").remove(outputPaths);
  }

  // 3. Campaign-scoped references (product + scene only).
  const { data: gens } = await supabase
    .from("generations")
    .select("product_reference_path, scene_reference_path")
    .eq("campaign_id", parsed.campaignId);
  const refPaths = (gens ?? [])
    .flatMap((g) => [g.product_reference_path, g.scene_reference_path])
    .filter((p): p is string => !!p);
  if (refPaths.length > 0) {
    await service.storage.from("campaign-references").remove(refPaths);
  }

  // 4. Delete the row. Cascade handles all related tables.
  const { error: dErr } = await supabase
    .from("campaigns")
    .delete()
    .eq("id", parsed.campaignId)
    .eq("user_id", userId);
  if (dErr) throw dErr;

  return { ok: true, localFolderSlug: campaign.local_folder_slug };
}
