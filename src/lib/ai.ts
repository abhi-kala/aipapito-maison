// Provider router. Data-driven so adding a model is a config change.
// See skills/aipapito-platform/SKILL_VIDEO_PROVIDER_ROUTER.md.

export type ImageProviderKey = "nano-banana-pro" | "openai-gpt-image-1" | "replicate-gpt-image-2";
export type VideoProviderKey =
  | "seedance-2"
  | "seedance-2-evolink"
  | "kling-v3-evolink"
  | "wan21-i2v"
  | "kling"
  | "hailuo";

export interface ImageProviderConfig {
  kind: "image";
  sdk: "replicate" | "openai";
  model: string;
  supportsImageInput: boolean;
  supportsImageEdit: boolean;
}

export interface VideoProviderConfig {
  kind: "i2v";
  sdk: "replicate" | "evolink";
  model: string;
  // Allowed clip durations in seconds. evolink Seedance 2 accepts any integer
  // 4–15; we surface a representative ladder.
  durations: number[];
  defaultDuration: number;
}

export const IMAGE_PROVIDERS: Record<ImageProviderKey, ImageProviderConfig> = {
  "nano-banana-pro": {
    kind: "image",
    sdk: "replicate",
    model: "google/nano-banana-pro",
    supportsImageInput: true,
    supportsImageEdit: true,
  },
  "openai-gpt-image-1": {
    kind: "image",
    sdk: "openai",
    model: "gpt-image-1",
    supportsImageInput: true,
    supportsImageEdit: true,
  },
  "replicate-gpt-image-2": {
    kind: "image",
    sdk: "replicate",
    model: "openai/gpt-image-2",
    supportsImageInput: true,
    supportsImageEdit: true,
  },
};

// Seedance 1 is intentionally absent. Per locked stack: Seedance 2 only.
export const VIDEO_PROVIDERS: Record<VideoProviderKey, VideoProviderConfig> = {
  "seedance-2": {
    kind: "i2v",
    sdk: "replicate",
    model: "bytedance/seedance-1-pro", // 2.x pinned via env override
    durations: [5, 10],
    defaultDuration: 5,
  },
  "seedance-2-evolink": {
    kind: "i2v",
    sdk: "evolink",
    model: "seedance-2.0-image-to-video",
    durations: [4, 5, 6, 8, 10, 12, 15],
    defaultDuration: 8,
  },
  "kling-v3-evolink": {
    kind: "i2v",
    sdk: "evolink",
    model: "kling-v3-image-to-video",
    durations: [3, 5, 8, 10, 12, 15],
    defaultDuration: 10,
  },
  "wan21-i2v": {
    kind: "i2v",
    sdk: "replicate",
    model: "wan-ai/wan2.1-i2v-480p",
    durations: [5],
    defaultDuration: 5,
  },
  kling: {
    kind: "i2v",
    sdk: "replicate",
    model: "kwaivgi/kling-v1.6-pro",
    durations: [5, 10],
    defaultDuration: 5,
  },
  hailuo: {
    kind: "i2v",
    sdk: "replicate",
    model: "minimax/hailuo-02",
    durations: [6],
    defaultDuration: 6,
  },
};

export function getImageProvider(key: ImageProviderKey): ImageProviderConfig {
  return IMAGE_PROVIDERS[key];
}
export function getVideoProvider(key: VideoProviderKey): VideoProviderConfig {
  return VIDEO_PROVIDERS[key];
}
