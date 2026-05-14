// Hidden — server-only. Composes a chat-edit prompt for image tweaks.

import { IDENTITY_PRESERVATION } from "../image/identity-preservation";
import { PRODUCT_PRESERVATION } from "../image/product-preservation";
import { NEGATIVE_PROMPT } from "../image/negatives";
import { sanitizePromptText } from "@/lib/safe-words";

export interface ComposeEditInput {
  instruction: string;
  hasProductRef: boolean;
}

export function composeImageEditPrompt(input: ComposeEditInput): string {
  const parts: string[] = [IDENTITY_PRESERVATION];
  if (input.hasProductRef) parts.push(PRODUCT_PRESERVATION);
  parts.push(
    `User instruction: "${sanitizePromptText(input.instruction.trim())}". Preserve everything else from the input image without alteration.`,
  );
  parts.push(NEGATIVE_PROMPT);
  return parts.join(" ");
}
