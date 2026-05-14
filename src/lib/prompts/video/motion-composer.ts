// Hidden — server-only. Composes / rewrites motion + camera sentences.
// See skills/aipapito-platform/SKILL_VIDEO_PROVIDER_ROUTER.md.

import type { VideoProviderKey } from "@/lib/ai";
import { I2V_ENVELOPE } from "./i2v-envelope";
import { SEEDANCE2_BOILERPLATE } from "./per-model/seedance2";
import { WAN21_BOILERPLATE } from "./per-model/wan21";
import { KLING_BOILERPLATE } from "./per-model/kling";
import { HAILUO_BOILERPLATE } from "./per-model/hailuo";

const BOILERPLATE: Record<VideoProviderKey, string> = {
  "seedance-2": SEEDANCE2_BOILERPLATE,
  "seedance-2-evolink": SEEDANCE2_BOILERPLATE, // same prompt style as Replicate Seedance 2
  "kling-v3-evolink": KLING_BOILERPLATE, // shares the Kling boilerplate
  "wan21-i2v": WAN21_BOILERPLATE,
  kling: KLING_BOILERPLATE,
  hailuo: HAILUO_BOILERPLATE,
};

export interface DraftMotionInput {
  intent?: string | null;
  previousMotion?: string | null;
  previousCamera?: string | null;
  tweakInstruction?: string | null;
}

export interface DraftMotionOutput {
  motionPrompt: string;
  cameraPrompt: string;
}

// Cheap, deterministic synthesis. Good enough to ship the inspector UI.
// Refine later by calling a small LLM for nuance.
export function draftMotionPrompt(input: DraftMotionInput): DraftMotionOutput {
  const baseMotion = input.previousMotion?.trim() || defaultMotionFromIntent(input.intent);
  const baseCamera = input.previousCamera?.trim() || "Slow push-in on a 35mm lens.";

  if (!input.tweakInstruction) {
    return { motionPrompt: baseMotion, cameraPrompt: baseCamera };
  }

  const t = input.tweakInstruction.toLowerCase();
  let motion = baseMotion;
  let camera = baseCamera;

  if (/\b(slow(?:er)?|slow it down)\b/.test(t)) {
    motion = ensureWord(motion, "slowly");
  } else if (/\b(faster|speed up)\b/.test(t)) {
    motion = motion.replace(/\bslowly\b/i, "").replace(/\s{2,}/g, " ").trim();
  }

  if (/\bless\b/.test(t)) {
    motion = reduceCues(motion);
  } else if (/\bmore\b/.test(t)) {
    motion = strengthenVerb(motion);
  }

  if (/\b(static|hold the frame|locked off|locked-off)\b/.test(t)) {
    camera = "Camera holds static.";
  } else if (/\bpush[- ]?in\b/.test(t)) {
    camera = "Slow push-in on a 35mm lens.";
  } else if (/\bpull[- ]?back\b/.test(t)) {
    camera = "Slow pull-back on a 35mm lens.";
  } else if (/\bpan\b/.test(t)) {
    camera = /right/.test(t) ? "Slow pan to the right." : "Slow pan to the left.";
  } else if (/\borbit\b/.test(t)) {
    camera = "Slow orbit around the subject.";
  } else if (/\bhandheld\b/.test(t)) {
    camera = "Gentle handheld.";
  }

  return { motionPrompt: motion, cameraPrompt: camera };
}

function defaultMotionFromIntent(intent?: string | null): string {
  const i = intent?.trim();
  if (!i) return "She turns her head slowly toward the camera.";
  // Use the intent as the motion seed; ensure it ends with a period.
  return /[.!?]$/.test(i) ? i : `${i}.`;
}

function ensureWord(sentence: string, word: string): string {
  if (new RegExp(`\\b${word}\\b`, "i").test(sentence)) return sentence;
  return sentence.replace(/\b(turns|lifts|walks|leans|tilts|glances|smiles)\b/i, (m) => `${m} ${word}`);
}

function reduceCues(sentence: string): string {
  // Drop everything after the first " and " or " while ".
  return sentence.replace(/(\.|\?|!)?\s*(and|while)\s+.*$/i, ".").trim();
}

function strengthenVerb(sentence: string): string {
  return sentence
    .replace(/\bturns\b/i, "pivots")
    .replace(/\bglances\b/i, "stares")
    .replace(/\bsmiles\b/i, "beams")
    .replace(/\bwalks\b/i, "strides");
}

// Final resolved prompt: envelope + boilerplate + motion + camera + duration.
// Stored in prompt_metadata for forensics; never returned to the client.
export function composeFinalVideoPrompt(input: {
  provider: VideoProviderKey;
  motionPrompt: string;
  cameraPrompt: string;
  durationSeconds: number;
}): string {
  return [
    I2V_ENVELOPE,
    BOILERPLATE[input.provider],
    `Motion: ${input.motionPrompt}`,
    `Camera: ${input.cameraPrompt}`,
    `Duration: ${input.durationSeconds}s.`,
  ].join(" ");
}
