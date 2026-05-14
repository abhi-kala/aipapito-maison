"use server";

// Extends an existing seedance-2-evolink video using evolink's
// reference-to-video endpoint. Pass the prior video itself; no ffmpeg /
// last-frame extraction. Output is a new generated_videos row with
// parent_video_id pointing at the source.
//
// See skills/aipapito-platform/SKILL_SEEDANCE_2_MULTI_SHOT.md for the
// continuation prompt structure (continuity rules, no pause, end mid-action).

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { generateSeedanceReferenceVideo } from "@/lib/evolink";
import { uploadOutputFromUrl, signedUrl } from "@/lib/storage";
import { scrubSecrets } from "@/lib/secrets-scrub";

const Input = z.object({
  parentVideoId: z.string().uuid(),
  continuationPrompt: z.string().min(10).max(4000),
  durationSeconds: z.number().int().min(4).max(15).default(15),
  aspectRatio: z
    .enum(["16:9", "9:16", "1:1", "4:3", "3:4", "21:9", "adaptive"])
    .optional(),
  quality: z.enum(["480p", "720p", "1080p"]).optional(),
  generateAudio: z.boolean().optional(),
  evolinkApiKey: z.string().min(20),
});

export async function extendVideo(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  const { data: parent, error } = await supabase
    .from("generated_videos")
    .select(
      "id, campaign_id, source_image_id, provider, storage_path, motion_prompt, camera_prompt, duration_seconds",
    )
    .eq("id", parsed.parentVideoId)
    .single();
  if (error || !parent) throw new Error("parent video not found");

  if (parent.provider !== "seedance-2-evolink") {
    throw new Error(
      `Extend is only supported for seedance-2-evolink videos (got ${parent.provider}). Re-render with evolink first.`,
    );
  }
  if (parent.duration_seconds > 15) {
    throw new Error(
      `evolink extend rejects videos longer than 15s as references (parent is ${parent.duration_seconds}s).`,
    );
  }

  const parentVideoUrl = await signedUrl("campaign-outputs", parent.storage_path);

  try {
    const r = await generateSeedanceReferenceVideo({
      apiKey: parsed.evolinkApiKey,
      prompt: parsed.continuationPrompt,
      videoUrls: [parentVideoUrl],
      duration: parsed.durationSeconds,
      aspectRatio: parsed.aspectRatio,
      quality: parsed.quality,
      generateAudio: parsed.generateAudio,
    });

    const { count: existing } = await supabase
      .from("generated_videos")
      .select("id", { count: "exact", head: true })
      .eq("source_image_id", parent.source_image_id);
    const v = (existing ?? 0) + 1;
    const local = `${parent.source_image_id.slice(0, 6)}-ext-v${v}.mp4`;

    const storagePath = await uploadOutputFromUrl(
      userId,
      parent.campaign_id,
      local,
      r.videoUrl,
      "video/mp4",
    );

    const { data: row, error: vErr } = await supabase
      .from("generated_videos")
      .insert({
        campaign_id: parent.campaign_id,
        source_image_id: parent.source_image_id,
        parent_video_id: parent.id,
        user_id: userId,
        provider: "seedance-2-evolink",
        motion_prompt: parsed.continuationPrompt.slice(0, 800),
        camera_prompt: parent.camera_prompt,
        edit_instruction: "extend",
        duration_seconds: parsed.durationSeconds,
        prompt_metadata: {
          mode: "extend",
          parent: parent.id,
          task_id: r.taskId,
          aspect_ratio: parsed.aspectRatio ?? "adaptive",
          quality: parsed.quality ?? "720p",
        },
        storage_path: storagePath,
        local_filename: `videos/${local}`,
      })
      .select(
        "id, storage_path, motion_prompt, camera_prompt, duration_seconds, provider, parent_video_id, edit_instruction, local_filename",
      )
      .single();
    if (vErr || !row) throw vErr ?? new Error("could not insert extended video");

    return { video: row };
  } catch (e) {
    throw new Error(scrubSecrets(e, parsed.evolinkApiKey).message);
  }
}
