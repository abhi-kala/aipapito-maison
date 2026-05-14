"use server";

// Returns every reference image path used in a campaign:
// - face references (from the model_profiles used in this campaign's generations)
// - product references (per generation)
// - scene references (per generation)
// Paths live in the `campaign-references` bucket. Caller resolves to signed URLs.

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";

const Input = z.object({ campaignId: z.string().uuid() });

export async function getCampaignReferences(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase } = await ensureMemberAndClient();

  const { data: gens } = await supabase
    .from("generations")
    .select("model_profile_id, product_reference_path, scene_reference_path")
    .eq("campaign_id", parsed.campaignId);

  const paths = new Set<string>();
  const modelIds = new Set<string>();

  for (const g of gens ?? []) {
    if (g.product_reference_path) paths.add(g.product_reference_path);
    if (g.scene_reference_path) paths.add(g.scene_reference_path);
    if (g.model_profile_id) modelIds.add(g.model_profile_id);
  }

  if (modelIds.size > 0) {
    const { data: profiles } = await supabase
      .from("model_profiles")
      .select("face_reference_paths")
      .in("id", Array.from(modelIds));
    for (const p of profiles ?? []) {
      for (const fr of (p.face_reference_paths as string[]) ?? []) paths.add(fr);
    }
  }

  return { paths: Array.from(paths) };
}
