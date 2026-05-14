"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { composeLuxuryImagePrompt } from "@/lib/prompts/image/system-envelope";
import { callImageProvider } from "@/lib/providers";
import { uploadOutputFromUrl, signedUrl } from "@/lib/storage";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const Input = z.object({
  campaignId: z.string().uuid(),
  modelProfileId: z.string().uuid(),
  sceneDescription: z.string().min(1).max(8000),
  productReferencePath: z.string().nullable().optional(),
  sceneReferencePath: z.string().nullable().optional(),
  provider: z.enum(["nano-banana-pro", "openai-gpt-image-1", "replicate-gpt-image-2"]),
  aspectRatio: z.enum(["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9"]).default("1:1"),
  moderationLevel: z.enum(["low", "auto"]).default("low"),
  apiKey: z.string().min(20),
  // Local-only ("offloaded") models: client has already re-uploaded the
  // cards under temp/ and passes the paths here. When present, these
  // override the model_profile's stored face/body paths and are deleted
  // after the generation completes.
  tempFacePaths: z.array(z.string()).max(3).optional(),
  tempBodyPaths: z.array(z.string()).max(2).optional(),
});

export async function generateStills(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  // Load the model profile so we know face + body refs + style notes + offload state.
  const { data: profile, error: pErr } = await supabase
    .from("model_profiles")
    .select(
      "face_reference_paths, body_reference_paths, notes_makeup, notes_luxury_style, metadata",
    )
    .eq("id", parsed.modelProfileId)
    .single();
  if (pErr || !profile) throw new Error("model profile not found");

  const offloaded =
    ((profile.metadata as { cloud_offloaded?: boolean } | null) ?? {}).cloud_offloaded === true;

  // For cloud-offloaded models the client must have already re-uploaded the
  // local cards to temp/ and passed the paths via tempFacePaths/tempBodyPaths.
  if (offloaded && (!parsed.tempFacePaths || parsed.tempFacePaths.length === 0)) {
    throw new Error(
      "This model is local-only. Client must re-upload the face card(s) and pass tempFacePaths before generating.",
    );
  }

  // Order: face refs (image_1 onward = identity), body refs, product, scene.
  const faceRefs = parsed.tempFacePaths
    ? parsed.tempFacePaths
    : ((profile.face_reference_paths as string[]) ?? []).slice(0, 3);
  const bodyRefs = parsed.tempBodyPaths
    ? parsed.tempBodyPaths
    : ((profile.body_reference_paths as string[]) ?? []).slice(0, 2);
  const refUrls: string[] = [];
  for (const p of faceRefs) refUrls.push(await signedUrl("campaign-references", p));
  for (const p of bodyRefs) refUrls.push(await signedUrl("campaign-references", p));
  if (parsed.productReferencePath)
    refUrls.push(await signedUrl("campaign-references", parsed.productReferencePath));
  if (parsed.sceneReferencePath)
    refUrls.push(await signedUrl("campaign-references", parsed.sceneReferencePath));

  const composed = composeLuxuryImagePrompt({
    sceneDescription: parsed.sceneDescription,
    hasProductRef: !!parsed.productReferencePath,
    hasSceneRef: !!parsed.sceneReferencePath,
    hasMakeup: !!profile.notes_makeup,
    makeupNotes: profile.notes_makeup,
    styleNotes: profile.notes_luxury_style,
    captureProfile: "editorial",
  });

  // Persist the generation row (user inputs only — never the resolved prompt).
  const { data: gen, error: gErr } = await supabase
    .from("generations")
    .insert({
      campaign_id: parsed.campaignId,
      user_id: userId,
      model_profile_id: parsed.modelProfileId,
      scene_description: parsed.sceneDescription,
      product_reference_path: parsed.productReferencePath ?? null,
      scene_reference_path: parsed.sceneReferencePath ?? null,
      provider: parsed.provider,
      prompt_metadata: {
        capture: "editorial",
        face_ref_count: faceRefs.length,
        has_product_ref: !!parsed.productReferencePath,
        has_scene_ref: !!parsed.sceneReferencePath,
      },
    })
    .select("id")
    .single();
  if (gErr || !gen) throw gErr ?? new Error("could not insert generation");

  // Variation count. During testing we generate 1 to save credits.
  // Flip back to 3 when the chat interface is wired in.
  const variations = 1;

  const assets = await callImageProvider({
    provider: parsed.provider,
    apiKey: parsed.apiKey,
    composedPrompt: composed,
    referenceUrls: refUrls,
    n: variations,
    aspectRatio: parsed.aspectRatio,
    moderationLevel: parsed.moderationLevel,
  });

  // Upload outputs to Supabase + insert generated_images rows.
  const images = [] as Array<{
    id: string;
    storage_path: string;
    local_filename: string;
  }>;
  for (let i = 0; i < assets.length; i++) {
    const local = `${String(i + 1).padStart(3, "0")}.png`;
    const path = await uploadOutputFromUrl(
      userId,
      parsed.campaignId,
      `${gen.id}-${local}`,
      assets[i]!.url,
      "image/png",
    );
    const { data: row, error: iErr } = await supabase
      .from("generated_images")
      .insert({
        campaign_id: parsed.campaignId,
        generation_id: gen.id,
        user_id: userId,
        storage_path: path,
        local_filename: `images/${local}`,
        width: assets[i]!.width,
        height: assets[i]!.height,
      })
      .select("id, storage_path, local_filename")
      .single();
    if (iErr || !row) throw iErr ?? new Error("could not insert image row");
    images.push(row);
  }

  // Clean up the temp re-upload paths now that the generation is done.
  // Fire and forget — failures here don't fail the whole generation.
  const tempToClean = [
    ...(parsed.tempFacePaths ?? []),
    ...(parsed.tempBodyPaths ?? []),
  ];
  if (tempToClean.length > 0) {
    const service = createSupabaseServiceClient();
    service.storage
      .from("campaign-references")
      .remove(tempToClean)
      .catch(() => undefined);
  }

  return { generationId: gen.id, images };
}
