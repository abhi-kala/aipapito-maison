"use client";

import {
  getOrCreateSubdirectory,
  writeBlobFile,
  writeJsonFile,
} from "@/lib/tenant-sdk-next/client";
import { ensureAppRoot } from "./workspace";

export async function ensureCampaignFolder(slug: string): Promise<FileSystemDirectoryHandle | null> {
  const root = await ensureAppRoot();
  if (!root) return null;
  const campaigns = await getOrCreateSubdirectory(root, "campaigns");
  const folder = await getOrCreateSubdirectory(campaigns, slug);
  await getOrCreateSubdirectory(folder, "references");
  await getOrCreateSubdirectory(folder, "images");
  await getOrCreateSubdirectory(folder, "videos");
  return folder;
}

export async function ensureModelsFolder(name: string): Promise<FileSystemDirectoryHandle | null> {
  const root = await ensureAppRoot();
  if (!root) return null;
  const models = await getOrCreateSubdirectory(root, "_models");
  const folder = await getOrCreateSubdirectory(models, name);
  await getOrCreateSubdirectory(folder, "face-refs");
  return folder;
}

export async function writeCampaignArtifact(
  campaignSlug: string,
  subdir: "images" | "videos" | "references",
  filename: string,
  blob: Blob,
): Promise<void> {
  const folder = await ensureCampaignFolder(campaignSlug);
  if (!folder) return;
  const sub = await getOrCreateSubdirectory(folder, subdir);
  await writeBlobFile(sub, filename, blob);
}

export async function writeSiblingPromptFile(
  campaignSlug: string,
  videoFilename: string,
  promptText: string,
): Promise<void> {
  const folder = await ensureCampaignFolder(campaignSlug);
  if (!folder) return;
  const videos = await getOrCreateSubdirectory(folder, "videos");
  const base = videoFilename.replace(/\.[^.]+$/, "");
  const txtBlob = new Blob([promptText], { type: "text/plain" });
  await writeBlobFile(videos, `${base}.prompt.txt`, txtBlob);
}

export async function writeCampaignManifest(slug: string, manifest: unknown): Promise<void> {
  const folder = await ensureCampaignFolder(slug);
  if (!folder) return;
  await writeJsonFile(folder, "campaign.json", manifest);
}

// Recursively removes a campaign folder from the member's local workspace.
// Returns true if the folder existed and was removed, false if the workspace
// isn't accessible or the folder didn't exist. NotFoundError is non-fatal.
export async function removeCampaignFolder(slug: string): Promise<boolean> {
  const root = await ensureAppRoot();
  if (!root) return false;
  try {
    const campaigns = await getOrCreateSubdirectory(root, "campaigns");
    await campaigns.removeEntry(slug, { recursive: true });
    return true;
  } catch (err) {
    if (err instanceof Error && err.name === "NotFoundError") return false;
    console.warn("[local-fs] removeCampaignFolder:", err);
    return false;
  }
}
