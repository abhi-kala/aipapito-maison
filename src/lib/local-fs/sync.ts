"use client";

// Mirrors a campaign's Supabase artifacts to the member's local folder.
// Idempotent — File System Access overwrites existing files of the same name,
// so a re-sync is safe.

import { getSignedUrls } from "@/actions/get-signed-urls";
import { getCampaignReferences } from "@/actions/get-campaign-references";
import {
  writeCampaignArtifact,
  writeCampaignManifest,
  writeSiblingPromptFile,
} from "./campaign";
import { getWorkspaceState } from "@/lib/tenant-sdk-next/client";
import type { CampaignManifest, ManifestImage, ManifestVideo } from "./manifest";

export interface SyncableImage {
  id: string;
  parent_image_id: string | null;
  generation_id: string | null;
  storage_path: string;
  local_filename: string | null;
  edit_instruction: string | null;
  is_locked: boolean;
  created_at: string;
}

export interface SyncableVideo {
  id: string;
  source_image_id: string;
  parent_video_id: string | null;
  storage_path: string;
  local_filename: string | null;
  motion_prompt: string;
  camera_prompt: string;
  duration_seconds: number;
  provider: string;
  edit_instruction: string | null;
  created_at: string;
}

export interface SyncableCampaign {
  id: string;
  title: string;
  local_folder_slug: string | null;
  created_at: string;
}

export interface SyncResult {
  status: "ok" | "no-folder" | "unsupported" | "permission-denied";
  imagesWritten: number;
  videosWritten: number;
  referencesWritten: number;
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  return res.blob();
}

function basename(localFilename: string | null, fallback: string): string {
  if (!localFilename) return fallback;
  const i = localFilename.lastIndexOf("/");
  return i >= 0 ? localFilename.slice(i + 1) : localFilename;
}

export async function syncCampaign(
  campaign: SyncableCampaign,
  images: SyncableImage[],
  videos: SyncableVideo[],
): Promise<SyncResult> {
  const slug = campaign.local_folder_slug ?? campaign.id;

  const ws = await getWorkspaceState();
  if (ws.status === "unsupported-browser") {
    return { status: "unsupported", imagesWritten: 0, videosWritten: 0, referencesWritten: 0 };
  }
  if (ws.status === "no-folder") {
    return { status: "no-folder", imagesWritten: 0, videosWritten: 0, referencesWritten: 0 };
  }
  if (ws.status === "permission-denied") {
    return { status: "permission-denied", imagesWritten: 0, videosWritten: 0, referencesWritten: 0 };
  }

  // Fetch reference paths for this campaign (face / product / scene) in parallel
  // with the output URL signing.
  const refsPromise = getCampaignReferences({ campaignId: campaign.id });

  const outputPaths = [
    ...images.map((i) => i.storage_path),
    ...videos.map((v) => v.storage_path),
  ];

  const [refsResult, signedOutputs] = await Promise.all([
    refsPromise,
    outputPaths.length > 0
      ? getSignedUrls({ bucket: "campaign-outputs", paths: outputPaths })
      : Promise.resolve<{ path: string; url: string }[]>([]),
  ]);

  const map = new Map(signedOutputs.map((s) => [s.path, s.url]));

  // Mirror references
  let referencesWritten = 0;
  if (refsResult.paths.length > 0) {
    const signedRefs = await getSignedUrls({
      bucket: "campaign-references",
      paths: refsResult.paths,
    });
    for (const r of signedRefs) {
      const fname = r.path.split("/").pop() ?? `${r.path.slice(-12)}`;
      try {
        const blob = await fetchBlob(r.url);
        await writeCampaignArtifact(slug, "references", fname, blob);
        referencesWritten++;
      } catch (err) {
        console.warn("[sync] reference write failed:", r.path, err);
      }
    }
  }

  if (outputPaths.length === 0) {
    await writeCampaignManifest(slug, buildManifest(campaign, slug, images, videos));
    return { status: "ok", imagesWritten: 0, videosWritten: 0, referencesWritten };
  }

  let imagesWritten = 0;
  for (const img of images) {
    const url = map.get(img.storage_path);
    if (!url) continue;
    const filename = basename(img.local_filename, `${img.id.slice(0, 6)}.png`);
    const blob = await fetchBlob(url);
    await writeCampaignArtifact(slug, "images", filename, blob);
    imagesWritten++;
  }

  let videosWritten = 0;
  for (const vid of videos) {
    const url = map.get(vid.storage_path);
    if (!url) continue;
    const filename = basename(vid.local_filename, `${vid.id.slice(0, 6)}.mp4`);
    const blob = await fetchBlob(url);
    await writeCampaignArtifact(slug, "videos", filename, blob);
    await writeSiblingPromptFile(
      slug,
      filename,
      [
        `Motion: ${vid.motion_prompt}`,
        `Camera: ${vid.camera_prompt}`,
        `Duration: ${vid.duration_seconds}s`,
        `Provider: ${vid.provider}`,
      ].join("\n"),
    );
    videosWritten++;
  }

  await writeCampaignManifest(slug, buildManifest(campaign, slug, images, videos));
  return { status: "ok", imagesWritten, videosWritten, referencesWritten };
}

function buildManifest(
  campaign: SyncableCampaign,
  slug: string,
  images: SyncableImage[],
  videos: SyncableVideo[],
): CampaignManifest {
  return {
    id: campaign.id,
    title: campaign.title,
    slug,
    created_at: campaign.created_at,
    images: images.map<ManifestImage>((i) => ({
      id: i.id,
      generation_id: i.generation_id,
      parent_image_id: i.parent_image_id,
      filename: i.local_filename ?? `${i.id.slice(0, 6)}.png`,
      edit_instruction: i.edit_instruction,
      is_locked: i.is_locked,
      created_at: i.created_at,
    })),
    videos: videos.map<ManifestVideo>((v) => ({
      id: v.id,
      source_image_id: v.source_image_id,
      parent_video_id: v.parent_video_id,
      provider: v.provider,
      motion_prompt: v.motion_prompt,
      camera_prompt: v.camera_prompt,
      edit_instruction: v.edit_instruction,
      duration_seconds: v.duration_seconds,
      filename: v.local_filename ?? `${v.id.slice(0, 6)}.mp4`,
      created_at: v.created_at,
    })),
  };
}
