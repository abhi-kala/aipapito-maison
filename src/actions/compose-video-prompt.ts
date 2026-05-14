"use server";

// Pure synthesis. No provider call. Lets the UI show + edit the draft
// motion + camera lines before the member commits to generation.

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { draftMotionPrompt } from "@/lib/prompts/video/motion-composer";
import { getVideoProvider, type VideoProviderKey } from "@/lib/ai";

const Input = z.object({
  sourceImageId: z.string().uuid(),
  intent: z.string().max(500).optional(),
  previousVideoId: z.string().uuid().optional(),
  provider: z
    .enum([
      "seedance-2",
      "seedance-2-evolink",
      "kling-v3-evolink",
      "wan21-i2v",
      "kling",
      "hailuo",
    ])
    .default("seedance-2-evolink"),
});

export async function composeVideoPrompt(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase } = await ensureMemberAndClient();

  let previousMotion: string | null = null;
  let previousCamera: string | null = null;
  if (parsed.previousVideoId) {
    const { data } = await supabase
      .from("generated_videos")
      .select("motion_prompt, camera_prompt")
      .eq("id", parsed.previousVideoId)
      .single();
    previousMotion = data?.motion_prompt ?? null;
    previousCamera = data?.camera_prompt ?? null;
  }

  const draft = draftMotionPrompt({
    intent: parsed.intent ?? null,
    previousMotion,
    previousCamera,
    tweakInstruction: null,
  });

  const cfg = getVideoProvider(parsed.provider as VideoProviderKey);
  return {
    motionPrompt: draft.motionPrompt,
    cameraPrompt: draft.cameraPrompt,
    durationSeconds: cfg.defaultDuration,
    allowedDurations: cfg.durations,
  };
}
