"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { composeFinalVideoPrompt } from "@/lib/prompts/video/motion-composer";
import { callVideoProvider } from "@/lib/providers";
import { uploadOutputFromUrl, signedUrl } from "@/lib/storage";

const Input = z.object({
  sourceImageId: z.string().uuid(),
  provider: z.enum([
    "seedance-2",
    "seedance-2-evolink",
    "kling-v3-evolink",
    "wan21-i2v",
    "kling",
    "hailuo",
  ]),
  aspectRatio: z
    .enum(["16:9", "9:16", "1:1", "4:3", "3:4", "21:9", "adaptive"])
    .optional(),
  quality: z.enum(["480p", "720p", "1080p"]).optional(),
  generateAudio: z.boolean().optional(),
  motionPrompt: z.string().min(1).max(4000),
  cameraPrompt: z.string().min(1).max(400),
  durationSeconds: z.number().int().positive().max(60),
  apiKey: z.string().min(20),
  // Kling V3 multi-shot: when supplied, server uses customize / multi_prompt
  // mode. Sum of shot durations must equal durationSeconds.
  klingShots: z
    .array(
      z.object({
        index: z.number().int().min(1).max(6),
        prompt: z.string().min(1).max(512),
        duration: z.number().int().min(1).max(15),
      }),
    )
    .max(6)
    .optional(),
});

export async function generateVideo(input: z.infer<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  const { data: src, error: sErr } = await supabase
    .from("generated_images")
    .select("id, campaign_id, storage_path, is_locked")
    .eq("id", parsed.sourceImageId)
    .single();
  if (sErr || !src) throw new Error("source image not found");
  if (!src.is_locked) throw new Error("source image must be locked before generating video");

  const sourceUrl = await signedUrl("campaign-outputs", src.storage_path);

  const composed = composeFinalVideoPrompt({
    provider: parsed.provider,
    motionPrompt: parsed.motionPrompt,
    cameraPrompt: parsed.cameraPrompt,
    durationSeconds: parsed.durationSeconds,
  });

  const asset = await callVideoProvider({
    provider: parsed.provider,
    apiKey: parsed.apiKey,
    composedPrompt: composed,
    sourceImageUrl: sourceUrl,
    durationSeconds: parsed.durationSeconds,
    aspectRatio: parsed.aspectRatio,
    quality: parsed.quality,
    generateAudio: parsed.generateAudio,
    klingShots: parsed.klingShots,
  });

  // Count existing siblings for filename: <imgPrefix>-<provider>-vN.mp4
  const { count: existing } = await supabase
    .from("generated_videos")
    .select("id", { count: "exact", head: true })
    .eq("source_image_id", src.id);
  const v = (existing ?? 0) + 1;
  const local = `${src.id.slice(0, 6)}-${parsed.provider}-v${v}.mp4`;

  const storagePath = await uploadOutputFromUrl(
    userId,
    src.campaign_id,
    local,
    asset.url,
    "video/mp4",
  );

  const { data: row, error: vErr } = await supabase
    .from("generated_videos")
    .insert({
      campaign_id: src.campaign_id,
      source_image_id: src.id,
      user_id: userId,
      provider: parsed.provider,
      motion_prompt: parsed.motionPrompt,
      camera_prompt: parsed.cameraPrompt,
      duration_seconds: parsed.durationSeconds,
      prompt_metadata: { envelope: "v1", final_length: composed.length },
      storage_path: storagePath,
      local_filename: `videos/${local}`,
    })
    .select("id, storage_path, motion_prompt, camera_prompt, duration_seconds, provider, local_filename")
    .single();
  if (vErr || !row) throw vErr ?? new Error("could not insert video row");

  return { video: row };
}
