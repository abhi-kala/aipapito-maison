"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { draftMotionPrompt, composeFinalVideoPrompt } from "@/lib/prompts/video/motion-composer";
import { callVideoProvider } from "@/lib/providers";
import { uploadOutputFromUrl, signedUrl } from "@/lib/storage";
import type { VideoProviderKey } from "@/lib/ai";

const Input = z.object({
  parentVideoId: z.string().uuid(),
  instruction: z.string().min(1).max(500),
  // Replicate key (used by seedance-2 / wan21 / kling / hailuo)
  apiKey: z.string().min(20),
  // Evolink key (used only when the parent video's provider is seedance-2-evolink)
  evolinkApiKey: z.string().optional(),
});

export async function tweakVideo(input: z.infer<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  const { data: parent, error } = await supabase
    .from("generated_videos")
    .select(
      "id, campaign_id, source_image_id, provider, motion_prompt, camera_prompt, duration_seconds",
    )
    .eq("id", parsed.parentVideoId)
    .single();
  if (error || !parent) throw new Error("parent video not found");

  const { data: src, error: sErr } = await supabase
    .from("generated_images")
    .select("id, storage_path")
    .eq("id", parent.source_image_id)
    .single();
  if (sErr || !src) throw new Error("source image not found");

  const draft = draftMotionPrompt({
    previousMotion: parent.motion_prompt,
    previousCamera: parent.camera_prompt,
    tweakInstruction: parsed.instruction,
  });

  const composed = composeFinalVideoPrompt({
    provider: parent.provider as VideoProviderKey,
    motionPrompt: draft.motionPrompt,
    cameraPrompt: draft.cameraPrompt,
    durationSeconds: parent.duration_seconds,
  });

  const sourceUrl = await signedUrl("campaign-outputs", src.storage_path);

  const providerKey =
    parent.provider === "seedance-2-evolink"
      ? parsed.evolinkApiKey ?? ""
      : parsed.apiKey;
  if (parent.provider === "seedance-2-evolink" && !providerKey) {
    throw new Error("Missing Evolink API key for tweaking a seedance-2-evolink video.");
  }

  const asset = await callVideoProvider({
    provider: parent.provider as VideoProviderKey,
    apiKey: providerKey,
    composedPrompt: composed,
    sourceImageUrl: sourceUrl,
    durationSeconds: parent.duration_seconds,
  });

  const { count: existing } = await supabase
    .from("generated_videos")
    .select("id", { count: "exact", head: true })
    .eq("source_image_id", parent.source_image_id);
  const v = (existing ?? 0) + 1;
  const local = `${parent.source_image_id.slice(0, 6)}-${parent.provider}-v${v}.mp4`;

  const storagePath = await uploadOutputFromUrl(
    userId,
    parent.campaign_id,
    local,
    asset.url,
    "video/mp4",
  );

  const { data: row, error: vErr } = await supabase
    .from("generated_videos")
    .insert({
      campaign_id: parent.campaign_id,
      source_image_id: parent.source_image_id,
      parent_video_id: parent.id,
      user_id: userId,
      provider: parent.provider,
      motion_prompt: draft.motionPrompt,
      camera_prompt: draft.cameraPrompt,
      edit_instruction: parsed.instruction,
      duration_seconds: parent.duration_seconds,
      prompt_metadata: { envelope: "v1", parent: parent.id },
      storage_path: storagePath,
      local_filename: `videos/${local}`,
    })
    .select(
      "id, storage_path, motion_prompt, camera_prompt, duration_seconds, provider, parent_video_id, edit_instruction, local_filename",
    )
    .single();
  if (vErr || !row) throw vErr ?? new Error("could not insert child video");

  return { video: row };
}
