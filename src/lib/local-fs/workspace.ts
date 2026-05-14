"use client";

// Member-facing local workspace. Wraps the SDK's File System Access primitives
// with the conventions for luxury-campaign-studio.

import {
  getWorkspaceState,
  pickWorkspaceFolder,
  getOrCreateSubdirectory,
} from "@/lib/tenant-sdk-next/client";

export const APP_FOLDER_NAME = "luxury-campaign-studio";

export async function ensureAppRoot(): Promise<FileSystemDirectoryHandle | null> {
  const state = await getWorkspaceState();
  if (state.status !== "ready" || !state.rootHandle) return null;
  return getOrCreateSubdirectory(state.rootHandle, APP_FOLDER_NAME);
}

export async function promptForWorkspace(): Promise<void> {
  await pickWorkspaceFolder();
}
