"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { composeImageEditPrompt } from "@/lib/prompts/image-edit/edit-envelope";
import { callImageEditProvider } from "@/lib/providers";
import { uploadOutputFromUrl, signedUrl } from "@/lib/storage";

const Input = z.object({
  parentImageId: z.string().uuid(),
  instruction: z.string().min(1).max(500),
  provider: z.enum(["nano-banana-pro", "openai-gpt-image-1", "replicate-gpt-image-2"]).default("nano-banana-pro"),
  apiKey: z.string().min(20),
});

export async function tweakImage(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  const { data: parent, error: pErr } = await supabase
    .from("generated_images")
    .select("id, campaign_id, storage_path, generation_id")
    .eq("id", parsed.parentImageId)
    .single();
  if (pErr || !parent) throw new Error("parent image not found");

  // Get a signed URL the provider can fetch.
  const inputUrl = await signedUrl("campaign-outputs", parent.storage_path);

  // Look up whether the original generation had a product ref so we keep
  // product preservation language in the edit envelope.
  let hasProductRef = false;
  if (parent.generation_id) {
    const { data: gen } = await supabase
      .from("generations")
      .select("product_reference_path")
      .eq("id", parent.generation_id)
      .single();
    hasProductRef = !!gen?.product_reference_path;
  }

  const composed = composeImageEditPrompt({
    instruction: parsed.instruction,
    hasProductRef,
  });

  const asset = await callImageEditProvider({
    provider: parsed.provider,
    apiKey: parsed.apiKey,
    composedPrompt: composed,
    inputImageUrl: inputUrl,
  });

  const childIdSuffix = Math.random().toString(36).slice(2, 6);
  const local = `${parent.id.slice(0, 6)}-${childIdSuffix}.png`;
  const storedPath = await uploadOutputFromUrl(
    userId,
    parent.campaign_id,
    `edit-${parent.id}-${childIdSuffix}.png`,
    asset.url,
    "image/png",
  );

  const { data: row, error: iErr } = await supabase
    .from("generated_images")
    .insert({
      campaign_id: parent.campaign_id,
      generation_id: parent.generation_id,
      parent_image_id: parent.id,
      user_id: userId,
      storage_path: storedPath,
      local_filename: `images/${local}`,
      edit_instruction: parsed.instruction,
    })
    .select("id, storage_path, parent_image_id, edit_instruction, local_filename")
    .single();
  if (iErr || !row) throw iErr ?? new Error("could not insert child image");

  return { image: row };
}
