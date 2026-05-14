// Provider call helpers. Server-only. Each function constructs a fresh client
// from the user's API key and returns one or more output URLs.
//
// Constraints (see SKILL_HIDDEN_PROMPT_SERVER_ACTION.md):
// - Never persist the API key
// - Never log the key or include it in error messages
// - Construct clients per call, not module-level

import Replicate from "replicate";
import OpenAI from "openai";
import { scrubSecrets } from "./secrets-scrub";
import {
  getImageProvider,
  getVideoProvider,
  type ImageProviderKey,
  type VideoProviderKey,
} from "./ai";

export interface GeneratedAsset {
  url: string;
  width?: number;
  height?: number;
}

export type AspectRatio = "1:1" | "2:3" | "3:2" | "3:4" | "4:3" | "9:16" | "16:9";

export interface ImageProviderExtras {
  aspectRatio?: AspectRatio;
  moderationLevel?: "low" | "auto";
}

// Maps our internal { prompt, referenceUrls, extras } into the parameter
// shape each Replicate model expects. Different model authors picked
// different param names (image_input, input_images, image, etc).
function replicateInputFor(
  provider: ImageProviderKey | "image-edit",
  prompt: string,
  refs: string[],
  extras: ImageProviderExtras = {},
): Record<string, unknown> {
  if (provider === "nano-banana-pro" || provider === "image-edit") {
    return { prompt, image_input: refs };
  }
  if (provider === "replicate-gpt-image-2") {
    const base: Record<string, unknown> = {
      prompt,
      number_of_images: 1,
      quality: "high",
      output_format: "png",
      moderation_level: extras.moderationLevel ?? "low",
    };
    if (extras.aspectRatio) {
      // gpt-image-2 only accepts 1:1, 2:3, 3:2. Map richer member-facing
      // ratios to the closest supported value.
      const mapToGptImage2: Record<string, "1:1" | "2:3" | "3:2"> = {
        "1:1": "1:1",
        "2:3": "2:3",
        "3:2": "3:2",
        "3:4": "2:3",
        "4:3": "3:2",
        "9:16": "2:3",
        "16:9": "3:2",
      };
      base.aspect_ratio = mapToGptImage2[extras.aspectRatio] ?? "1:1";
    }
    if (refs.length > 0) base.input_images = refs;
    return base;
  }
  return { prompt };
}

function fileUrlFromReplicate(output: unknown): string[] {
  // Replicate v1+ returns FileOutput objects (with .url() / .toString()), plus
  // older shapes still occur: string, string[], { output: ... }.
  if (output == null) return [];
  if (typeof output === "string") return output.startsWith("http") ? [output] : [];
  if (Array.isArray(output)) return output.flatMap(fileUrlFromReplicate);
  if (typeof output === "object") {
    const o = output as { url?: unknown; output?: unknown; toString?: () => string };
    if (typeof o.url === "function") {
      try {
        const u = (o.url as () => unknown)();
        if (typeof u === "string" && u.startsWith("http")) return [u];
        if (u && typeof (u as { toString?: () => string }).toString === "function") {
          const s = (u as { toString: () => string }).toString();
          if (s.startsWith("http")) return [s];
        }
      } catch {
        // fall through
      }
    }
    if (typeof o.toString === "function") {
      const s = o.toString();
      if (s.startsWith("http")) return [s];
    }
    if ("output" in o) return fileUrlFromReplicate(o.output);
  }
  return [];
}

export async function callImageProvider(input: {
  provider: ImageProviderKey;
  apiKey: string;
  composedPrompt: string;
  referenceUrls: string[]; // signed URLs to the user's reference images
  n: number;
  aspectRatio?: AspectRatio;
  moderationLevel?: "low" | "auto";
}): Promise<GeneratedAsset[]> {
  const cfg = getImageProvider(input.provider);
  try {
    if (cfg.sdk === "replicate") {
      const client = new Replicate({ auth: input.apiKey });
      const modelInput = replicateInputFor(
        input.provider,
        input.composedPrompt,
        input.referenceUrls,
        { aspectRatio: input.aspectRatio, moderationLevel: input.moderationLevel },
      );
      const settled = await Promise.allSettled(
        Array.from({ length: input.n }).map(() =>
          client.run(cfg.model as `${string}/${string}`, { input: modelInput }),
        ),
      );
      const failures: string[] = [];
      const urls: string[] = [];
      for (const s of settled) {
        if (s.status === "fulfilled") {
          urls.push(...fileUrlFromReplicate(s.value));
        } else {
          const msg = s.reason instanceof Error ? s.reason.message : String(s.reason);
          failures.push(scrubSecrets(msg, input.apiKey).message);
        }
      }
      if (urls.length === 0) {
        throw new Error(
          failures.length
            ? `All ${input.n} predictions failed. First error: ${failures[0]}`
            : `Replicate returned no parseable URL.`,
        );
      }
      if (failures.length > 0) {
        console.warn(`[providers] ${failures.length}/${input.n} predictions failed:`, failures);
      }
      return urls.map((url) => ({ url }));
    }
    if (cfg.sdk === "openai") {
      const client = new OpenAI({ apiKey: input.apiKey });
      const res = await client.images.generate({
        model: cfg.model,
        prompt: input.composedPrompt,
        n: input.n,
        size: "1024x1024",
      });
      return (res.data ?? []).map((d) => ({ url: d.url ?? "" })).filter((a) => a.url);
    }
    throw new Error(`Unknown image SDK: ${cfg.sdk}`);
  } catch (err) {
    throw new Error(scrubSecrets(err, input.apiKey).message);
  }
}

export async function callImageEditProvider(input: {
  provider: ImageProviderKey;
  apiKey: string;
  composedPrompt: string;
  inputImageUrl: string;
}): Promise<GeneratedAsset> {
  const cfg = getImageProvider(input.provider);
  try {
    if (cfg.sdk === "replicate") {
      const client = new Replicate({ auth: input.apiKey });
      const modelInput = replicateInputFor(input.provider, input.composedPrompt, [
        input.inputImageUrl,
      ]);
      const result = await client.run(cfg.model as `${string}/${string}`, {
        input: modelInput,
      });
      const urls = fileUrlFromReplicate(result);
      if (!urls[0]) throw new Error("Provider returned no output");
      return { url: urls[0] };
    }
    if (cfg.sdk === "openai") {
      // gpt-image-1 edit endpoint. We pass the prior image as a URL fetched server-side.
      const client = new OpenAI({ apiKey: input.apiKey });
      const imgRes = await fetch(input.inputImageUrl);
      const imgBlob = await imgRes.blob();
      // The OpenAI SDK's images.edit expects a File; in Node we use a Blob-as-File shim.
      const file = new File([imgBlob], "input.png", { type: imgBlob.type || "image/png" });
      const res = await client.images.edit({
        model: cfg.model,
        prompt: input.composedPrompt,
        image: file,
        n: 1,
        size: "1024x1024",
      });
      const url = res.data?.[0]?.url;
      if (!url) throw new Error("Provider returned no output");
      return { url };
    }
    throw new Error(`Unknown image SDK: ${cfg.sdk}`);
  } catch (err) {
    throw new Error(scrubSecrets(err, input.apiKey).message);
  }
}

export async function callVideoProvider(input: {
  provider: VideoProviderKey;
  apiKey: string;
  composedPrompt: string;
  sourceImageUrl: string;
  durationSeconds: number;
  // evolink Seedance 2 extras (ignored by Replicate providers)
  aspectRatio?: import("./evolink").EvolinkAspectRatio;
  quality?: import("./evolink").EvolinkQuality;
  generateAudio?: boolean;
  lastFrameUrl?: string; // optional second image for first-last-frame mode
  // Kling V3 multi-shot: when present, switches to multi_prompt mode.
  klingShots?: import("./evolink").KlingShot[];
}): Promise<GeneratedAsset> {
  const cfg = getVideoProvider(input.provider);
  try {
    if (cfg.sdk === "evolink") {
      if (input.provider === "kling-v3-evolink") {
        const { generateKlingV3ImageToVideo } = await import("./evolink");
        const r = await generateKlingV3ImageToVideo({
          apiKey: input.apiKey,
          imageStart: input.sourceImageUrl,
          imageEnd: input.lastFrameUrl,
          prompt: input.composedPrompt,
          duration: input.durationSeconds,
          quality:
            input.quality === "480p" ? "720p" : (input.quality as "720p" | "1080p" | "4k" | undefined),
          sound: input.generateAudio,
          shots: input.klingShots,
        });
        return { url: r.videoUrl };
      }
      const { generateSeedanceEvolink } = await import("./evolink");
      const imageUrls = input.lastFrameUrl
        ? [input.sourceImageUrl, input.lastFrameUrl]
        : [input.sourceImageUrl];
      const r = await generateSeedanceEvolink({
        apiKey: input.apiKey,
        prompt: input.composedPrompt,
        imageUrls,
        duration: input.durationSeconds,
        aspectRatio: input.aspectRatio,
        quality: input.quality,
        generateAudio: input.generateAudio,
      });
      return { url: r.videoUrl };
    }
    // Replicate-backed providers (legacy seedance-2, wan21, kling, hailuo)
    const client = new Replicate({ auth: input.apiKey });
    const result = await client.run(cfg.model as `${string}/${string}`, {
      input: {
        prompt: input.composedPrompt,
        image: input.sourceImageUrl,
        duration: input.durationSeconds,
      },
    });
    const urls = fileUrlFromReplicate(result);
    if (!urls[0]) throw new Error("Provider returned no output");
    return { url: urls[0] };
  } catch (err) {
    throw new Error(scrubSecrets(err, input.apiKey).message);
  }
}
