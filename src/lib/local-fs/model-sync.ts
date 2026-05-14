"use client";

// Mirrors every saved model_profile to the member's local folder. Each model
// lands under _models/<slug>/ with face-card.png, body-card.png (if any), and
// profile.json. The local copies survive subscription cancellation and laptop
// re-syncs — Supabase is just a working cache.

import {
  getOrCreateSubdirectory,
  writeBlobFile,
  writeJsonFile,
} from "@/lib/tenant-sdk-next/client";
import { getWorkspaceState } from "@/lib/tenant-sdk-next/client";
import { ensureAppRoot } from "./workspace";
import { getSignedUrls } from "@/actions/get-signed-urls";

export interface ModelToSync {
  id: string;
  name: string;
  description: string | null;
  notesLuxuryStyle: string | null;
  facePaths: string[];
  bodyPaths: string[];
}

export interface ModelSyncResult {
  status: "ok" | "no-folder" | "unsupported" | "permission-denied";
  modelsWritten: number;
  filesWritten: number;
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

async function fetchBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  return res.blob();
}

export async function syncAllModels(models: ModelToSync[]): Promise<ModelSyncResult> {
  const ws = await getWorkspaceState();
  if (ws.status === "unsupported-browser") {
    return { status: "unsupported", modelsWritten: 0, filesWritten: 0 };
  }
  if (ws.status === "no-folder") {
    return { status: "no-folder", modelsWritten: 0, filesWritten: 0 };
  }
  if (ws.status === "permission-denied") {
    return { status: "permission-denied", modelsWritten: 0, filesWritten: 0 };
  }

  const root = await ensureAppRoot();
  if (!root) return { status: "no-folder", modelsWritten: 0, filesWritten: 0 };
  const modelsDir = await getOrCreateSubdirectory(root, "_models");

  // One signed-url batch for every face + body path across the library.
  const allPaths: string[] = [];
  for (const m of models) {
    allPaths.push(...m.facePaths, ...m.bodyPaths);
  }
  const signedMap = new Map<string, string>();
  if (allPaths.length > 0) {
    const signed = await getSignedUrls({
      bucket: "campaign-references",
      paths: allPaths,
    });
    for (const s of signed) signedMap.set(s.path, s.url);
  }

  let filesWritten = 0;
  for (const m of models) {
    const folder = await getOrCreateSubdirectory(modelsDir, slug(m.name));

    // Manifest first (cheap, useful even if image writes fail).
    await writeJsonFile(folder, "profile.json", {
      id: m.id,
      name: m.name,
      description: m.description,
      notes_luxury_style: m.notesLuxuryStyle,
      face_paths: m.facePaths,
      body_paths: m.bodyPaths,
    });

    // Face card(s)
    for (let i = 0; i < m.facePaths.length; i++) {
      const p = m.facePaths[i]!;
      const url = signedMap.get(p);
      if (!url) continue;
      try {
        const blob = await fetchBlob(url);
        const fname = i === 0 ? "face-card.png" : `face-${i + 1}.png`;
        await writeBlobFile(folder, fname, blob);
        filesWritten++;
      } catch (err) {
        console.warn("[model-sync] face write failed:", p, err);
      }
    }

    // Body card(s)
    for (let i = 0; i < m.bodyPaths.length; i++) {
      const p = m.bodyPaths[i]!;
      const url = signedMap.get(p);
      if (!url) continue;
      try {
        const blob = await fetchBlob(url);
        const fname = i === 0 ? "body-card.png" : `body-${i + 1}.png`;
        await writeBlobFile(folder, fname, blob);
        filesWritten++;
      } catch (err) {
        console.warn("[model-sync] body write failed:", p, err);
      }
    }
  }

  return { status: "ok", modelsWritten: models.length, filesWritten };
}
