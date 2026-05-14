"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { campaignSlug } from "@/lib/slug";

const Input = z.object({
  title: z.string().min(1).max(120).default("Untitled"),
  modelProfileId: z.string().uuid().optional(),
});

export async function createCampaign(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();
  const slug = campaignSlug(parsed.title);
  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      user_id: userId,
      title: parsed.title,
      local_folder_slug: slug,
      model_profile_id: parsed.modelProfileId ?? null,
    })
    .select("id, title, local_folder_slug, model_profile_id, created_at")
    .single();
  if (error) throw error;
  return data;
}

// Create a campaign + a new model profile in one shot. Used by the wizard
// "Create new" path.
const NewModelCampaignInput = z.object({
  title: z.string().min(1).max(120).default("Untitled"),
  model: z.object({
    name: z.string().min(1).max(80),
    description: z.string().max(500).optional(),
    notesLuxuryStyle: z.string().max(800).optional(),
    faceReferencePaths: z.array(z.string()).max(8).default([]),
  }),
});

export async function createCampaignWithNewModel(input: z.input<typeof NewModelCampaignInput>) {
  const parsed = NewModelCampaignInput.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();
  const slug = campaignSlug(parsed.title);

  const { data: profile, error: profErr } = await supabase
    .from("model_profiles")
    .insert({
      user_id: userId,
      name: parsed.model.name,
      description: parsed.model.description ?? null,
      notes_luxury_style: parsed.model.notesLuxuryStyle ?? null,
      face_reference_paths: parsed.model.faceReferencePaths,
    })
    .select("id, name")
    .single();
  if (profErr || !profile) throw profErr ?? new Error("could not create model profile");

  const { data: campaign, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      user_id: userId,
      title: parsed.title,
      local_folder_slug: slug,
      model_profile_id: profile.id,
    })
    .select("id, title, local_folder_slug, model_profile_id, created_at")
    .single();
  if (campErr || !campaign) throw campErr ?? new Error("could not create campaign");

  return { campaign, profile };
}
