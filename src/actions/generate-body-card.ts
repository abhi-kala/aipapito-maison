"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { composeBodyCardPrompt } from "@/lib/prompts/model-cards/body-card-template";
import { callImageProvider } from "@/lib/providers";
import { uploadReferenceBlob, signedUrl } from "@/lib/storage";
import { scrubSecrets } from "@/lib/secrets-scrub";

const Variables = z.object({
  ageRange: z.string().min(1).max(80),
  ethnicity: z.string().min(1).max(120),
  buildDescriptor: z.string().min(1).max(120),
  bustDescriptor: z.string().min(1).max(120),
  legDescriptor: z.string().min(1).max(120),
  hipDescriptor: z.string().min(1).max(120),
  silhouette: z.string().min(1).max(80),
});

const Input = z.object({
  variables: Variables,
  inspirationPaths: z.array(z.string()).max(4).default([]),
  apiKey: z.string().min(20),
});

export async function generateBodyCard(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { userId } = await ensureMemberAndClient();

  const composedPrompt = composeBodyCardPrompt(parsed.variables);

  const refUrls: string[] = [];
  for (const p of parsed.inspirationPaths) {
    refUrls.push(await signedUrl("campaign-references", p));
  }

  try {
    const assets = await callImageProvider({
      provider: "replicate-gpt-image-2",
      apiKey: parsed.apiKey,
      composedPrompt,
      referenceUrls: refUrls,
      n: 1,
      aspectRatio: "3:2",
      moderationLevel: "low",
    });
    if (!assets[0]) throw new Error("no card returned");

    const res = await fetch(assets[0].url);
    if (!res.ok) throw new Error(`download failed: ${res.status}`);
    const blob = await res.blob();
    const path = await uploadReferenceBlob(userId, `body/body-card-${Date.now()}.png`, blob);
    const url = await signedUrl("campaign-references", path);
    return { path, url };
  } catch (e) {
    throw new Error(scrubSecrets(e, parsed.apiKey).message);
  }
}
