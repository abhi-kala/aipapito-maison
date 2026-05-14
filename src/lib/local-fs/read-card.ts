"use client";

// Reads a model card (face-card.png / body-card.png) from the local workspace
// folder. Used to display offloaded models and to re-upload their bytes when
// the next generation needs cloud-reachable URLs.

import {
  getWorkspaceState,
  getOrCreateSubdirectory,
} from "@/lib/tenant-sdk-next/client";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

export async function readModelCardBlob(
  modelName: string,
  kind: "face" | "body",
): Promise<Blob | null> {
  const ws = await getWorkspaceState();
  if (ws.status !== "ready" || !ws.rootHandle) return null;
  try {
    const app = await getOrCreateSubdirectory(ws.rootHandle, "luxury-campaign-studio");
    const modelsDir = await getOrCreateSubdirectory(app, "_models");
    const folder = await getOrCreateSubdirectory(modelsDir, slugify(modelName));
    const filename = kind === "face" ? "face-card.png" : "body-card.png";
    const fh = await folder.getFileHandle(filename);
    return await fh.getFile();
  } catch {
    return null;
  }
}
