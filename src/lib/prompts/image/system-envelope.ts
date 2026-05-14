// Hidden — server-only. Composes the full luxury image prompt.
// See skills/aipapito-platform/SKILL_LUXURY_IMAGE_PROMPTING.md.

import { IDENTITY_PRESERVATION } from "./identity-preservation";
import { PRODUCT_PRESERVATION, SCENE_GROUNDING } from "./product-preservation";
import { capture, skinRealism, type CaptureProfile } from "./camera-lens";
import { NEGATIVE_PROMPT } from "./negatives";
import { sanitizePromptText } from "@/lib/safe-words";

export interface ComposeImageInput {
  sceneDescription: string;
  hasProductRef: boolean;
  hasSceneRef: boolean;
  hasMakeup: boolean;
  makeupNotes?: string | null;
  styleNotes?: string | null;
  captureProfile?: CaptureProfile;
}

export function composeLuxuryImagePrompt(input: ComposeImageInput): string {
  const parts: string[] = [IDENTITY_PRESERVATION];
  if (input.hasProductRef) parts.push(PRODUCT_PRESERVATION);
  if (input.hasSceneRef) parts.push(SCENE_GROUNDING);
  parts.push(skinRealism(input.hasMakeup, sanitizePromptText(input.makeupNotes ?? "")));
  parts.push(`Scene: ${sanitizePromptText(input.sceneDescription.trim())}.`);
  if (input.styleNotes?.trim()) {
    parts.push(`Styling: ${sanitizePromptText(input.styleNotes.trim())}.`);
  }
  parts.push(capture(input.captureProfile ?? "editorial"));
  parts.push(NEGATIVE_PROMPT);
  return parts.join(" ");
}
