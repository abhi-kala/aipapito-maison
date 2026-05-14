"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { composeFaceCardPrompt } from "@/lib/prompts/model-cards/face-card-template";
import { callImageProvider } from "@/lib/providers";
import { uploadReferenceBlob, signedUrl } from "@/lib/storage";
import { scrubSecrets } from "@/lib/secrets-scrub";

const Variables = z.object({
  age: z.string().min(1).max(20),
  ethnicity: z.string().min(1).max(120),
  hairDescriptor: z.string().min(1).max(200),
  bodyDescriptor: z.string().min(1).max(120),
  cheekboneStyle: z.string().min(1).max(80),
  noseDescriptor: z.string().min(1).max(80),
  eyeShape: z.string().min(1).max(120),
  lipFinish: z.string().min(1).max(120),
  skinTone: z.string().min(1).max(120),
  eyeshadow: z.string().min(1).max(120),
  lipColor: z.string().min(1).max(120),
  hairLength: z.string().min(1).max(80),
  hairTones: z.string().min(1).max(200),
});

const Input = z.object({
  variables: Variables,
  inspirationPaths: z.array(z.string()).max(4).default([]),
  apiKey: z.string().min(20),
});

export async function generateFaceCard(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { userId } = await ensureMemberAndClient();

  const composedPrompt = composeFaceCardPrompt(parsed.variables);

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

    // Pull the bytes and stash them in the user's references bucket so the
    // path can live on a model_profile forever.
    const res = await fetch(assets[0].url);
    if (!res.ok) throw new Error(`download failed: ${res.status}`);
    const blob = await res.blob();
    const path = await uploadReferenceBlob(userId, `face/face-card-${Date.now()}.png`, blob);
    const url = await signedUrl("campaign-references", path);
    return { path, url };
  } catch (e) {
    throw new Error(scrubSecrets(e, parsed.apiKey).message);
  }
}
