// Evolink.ai Seedance 2.0 image-to-video client.
// Async API: POST returns a task ID, then poll /v1/tasks/{id} until status
// is "completed". Result URLs valid 24h — caller mirrors to Supabase + local.
// See skills/aipapito-platform/SKILL_SEEDANCE_2_MULTI_SHOT.md for prompts.

const EVOLINK_BASE = "https://api.evolink.ai";

export type EvolinkAspectRatio =
  | "16:9"
  | "9:16"
  | "1:1"
  | "4:3"
  | "3:4"
  | "21:9"
  | "adaptive";

export type EvolinkQuality = "480p" | "720p" | "1080p";

export interface EvolinkSeedanceInput {
  apiKey: string;
  prompt: string;
  imageUrls: string[]; // 1 (first frame only) or 2 (first + last)
  duration: number; // 4–15
  aspectRatio?: EvolinkAspectRatio;
  quality?: EvolinkQuality;
  generateAudio?: boolean;
}

export interface EvolinkSeedanceResult {
  videoUrl: string;
  taskId: string;
  durationSeconds: number;
}

interface EvolinkTaskResponse {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress?: number;
  results?: string[];
  error?: { code: string; message: string; type: string };
}

const POLL_INTERVAL_MS = 4000;
const MAX_POLL_DURATION_MS = 5 * 60 * 1000; // 5 minutes hard cap

export async function generateSeedanceEvolink(
  input: EvolinkSeedanceInput,
): Promise<EvolinkSeedanceResult> {
  const body = {
    model: "seedance-2.0-image-to-video",
    prompt: input.prompt,
    image_urls: input.imageUrls,
    duration: input.duration,
    aspect_ratio: input.aspectRatio ?? "adaptive",
    quality: input.quality ?? "720p",
    generate_audio: input.generateAudio ?? true,
  };

  const createRes = await fetch(`${EVOLINK_BASE}/v1/videos/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!createRes.ok) {
    const txt = await createRes.text().catch(() => "");
    throw new Error(`evolink create failed: ${createRes.status} ${txt}`);
  }
  const created = (await createRes.json()) as { id: string };
  const taskId = created.id;
  if (!taskId) throw new Error("evolink: no task id returned");

  // Poll until completed or hard timeout.
  const start = Date.now();
  while (Date.now() - start < MAX_POLL_DURATION_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const pollRes = await fetch(`${EVOLINK_BASE}/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
    });
    if (!pollRes.ok) {
      const txt = await pollRes.text().catch(() => "");
      throw new Error(`evolink poll failed: ${pollRes.status} ${txt}`);
    }
    const task = (await pollRes.json()) as EvolinkTaskResponse;
    if (task.status === "failed") {
      throw new Error(
        `evolink task failed: ${task.error?.message ?? task.error?.code ?? "unknown"}`,
      );
    }
    if (task.status === "completed") {
      const url = task.results?.[0];
      if (!url) throw new Error("evolink: completed task has no result url");
      return { videoUrl: url, taskId, durationSeconds: input.duration };
    }
    // pending or processing — keep polling
  }
  throw new Error("evolink: poll timed out (5 minutes)");
}

// ============================================================
// Reference-to-Video (extends + multi-shot from prior videos)
// ============================================================
// Accepts 0–3 video clips (.mp4/.mov, 2–15s each, total ≤15s) AND/OR
// 0–9 image references AND/OR 0–3 audio clips. The prompt does the narrative
// stitching: e.g. "Continue from the prior video, the bride and the ex turn
// toward the groom and..."
//
// Use this for the "extend my 15s clip" flow. No ffmpeg needed — just pass
// the prior video's signed URL in videoUrls[0].

export interface EvolinkReferenceVideoInput {
  apiKey: string;
  prompt: string;
  videoUrls?: string[]; // 0–3 videos; total duration ≤ 15s
  imageUrls?: string[]; // 0–9 still references
  duration: number; // 4–15 (output duration)
  aspectRatio?: EvolinkAspectRatio;
  quality?: EvolinkQuality;
  generateAudio?: boolean;
}

export async function generateSeedanceReferenceVideo(
  input: EvolinkReferenceVideoInput,
): Promise<EvolinkSeedanceResult> {
  const body: Record<string, unknown> = {
    model: "seedance-2.0-reference-to-video",
    prompt: input.prompt,
    duration: input.duration,
    aspect_ratio: input.aspectRatio ?? "adaptive",
    quality: input.quality ?? "720p",
    generate_audio: input.generateAudio ?? true,
  };
  if (input.videoUrls?.length) body.video_urls = input.videoUrls;
  if (input.imageUrls?.length) body.image_urls = input.imageUrls;

  const createRes = await fetch(`${EVOLINK_BASE}/v1/videos/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!createRes.ok) {
    const txt = await createRes.text().catch(() => "");
    throw new Error(`evolink ref-to-video create failed: ${createRes.status} ${txt}`);
  }
  const created = (await createRes.json()) as { id: string };
  const taskId = created.id;
  if (!taskId) throw new Error("evolink ref-to-video: no task id returned");

  const start = Date.now();
  while (Date.now() - start < MAX_POLL_DURATION_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const pollRes = await fetch(`${EVOLINK_BASE}/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
    });
    if (!pollRes.ok) {
      const txt = await pollRes.text().catch(() => "");
      throw new Error(`evolink ref-to-video poll failed: ${pollRes.status} ${txt}`);
    }
    const task = (await pollRes.json()) as EvolinkTaskResponse;
    if (task.status === "failed") {
      throw new Error(
        `evolink ref-to-video task failed: ${task.error?.message ?? task.error?.code ?? "unknown"}`,
      );
    }
    if (task.status === "completed") {
      const url = task.results?.[0];
      if (!url) throw new Error("evolink ref-to-video: completed but no result url");
      return { videoUrl: url, taskId, durationSeconds: input.duration };
    }
  }
  throw new Error("evolink ref-to-video: poll timed out (5 minutes)");
}

// ============================================================
// Kling V3 Image-to-Video (multi-shot native via multi_prompt[])
// ============================================================
// See skills/aipapito-platform/SKILL_KLING_V3_MULTI_SHOT.md.
// Sum of shot durations MUST equal `duration`. Max 6 shots.

export type KlingQuality = "720p" | "1080p" | "4k";

export interface KlingShot {
  index: number;
  prompt: string;
  duration: number; // seconds; the API expects this as a string
}

export interface EvolinkKlingV3Input {
  apiKey: string;
  imageStart: string; // signed URL for the first frame (locked still)
  imageEnd?: string;
  prompt?: string; // single-shot fallback; ignored when shots provided
  negativePrompt?: string;
  duration: number; // 3–15
  quality?: KlingQuality;
  sound?: boolean;
  shots?: KlingShot[]; // 1–6; when set, multi_shot/customize is used
}

export interface EvolinkKlingV3Result {
  videoUrl: string;
  taskId: string;
  durationSeconds: number;
}

export async function generateKlingV3ImageToVideo(
  input: EvolinkKlingV3Input,
): Promise<EvolinkKlingV3Result> {
  if (input.shots) {
    const total = input.shots.reduce((s, x) => s + x.duration, 0);
    if (total !== input.duration) {
      throw new Error(
        `Kling V3 shot durations sum to ${total}s but total duration is ${input.duration}s. They must match.`,
      );
    }
    if (input.shots.length < 1 || input.shots.length > 6) {
      throw new Error(`Kling V3 multi-shot requires 1–6 shots (got ${input.shots.length}).`);
    }
  }

  const body: Record<string, unknown> = {
    model: "kling-v3-image-to-video",
    image_start: input.imageStart,
    duration: input.duration,
    quality: input.quality ?? "720p",
    sound: input.sound ? "on" : "off",
  };
  if (input.imageEnd) body.image_end = input.imageEnd;
  if (input.negativePrompt) body.negative_prompt = input.negativePrompt;
  if (input.shots && input.shots.length > 0) {
    body.model_params = {
      multi_shot: true,
      shot_type: "customize",
      multi_prompt: input.shots.map((s) => ({
        index: s.index,
        prompt: s.prompt,
        duration: String(s.duration),
      })),
    };
  } else if (input.prompt) {
    body.prompt = input.prompt;
  }

  const createRes = await fetch(`${EVOLINK_BASE}/v1/videos/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!createRes.ok) {
    const txt = await createRes.text().catch(() => "");
    throw new Error(`evolink kling-v3 create failed: ${createRes.status} ${txt}`);
  }
  const created = (await createRes.json()) as { id: string };
  const taskId = created.id;
  if (!taskId) throw new Error("evolink kling-v3: no task id returned");

  const start = Date.now();
  while (Date.now() - start < MAX_POLL_DURATION_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    const pollRes = await fetch(`${EVOLINK_BASE}/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
    });
    if (!pollRes.ok) {
      const txt = await pollRes.text().catch(() => "");
      throw new Error(`evolink kling-v3 poll failed: ${pollRes.status} ${txt}`);
    }
    const task = (await pollRes.json()) as EvolinkTaskResponse;
    if (task.status === "failed") {
      throw new Error(
        `evolink kling-v3 task failed: ${task.error?.message ?? task.error?.code ?? "unknown"}`,
      );
    }
    if (task.status === "completed") {
      const url = task.results?.[0];
      if (!url) throw new Error("evolink kling-v3: completed but no result url");
      return { videoUrl: url, taskId, durationSeconds: input.duration };
    }
  }
  throw new Error("evolink kling-v3: poll timed out (5 minutes)");
}
