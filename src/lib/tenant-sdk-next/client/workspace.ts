"use client";

// File System Access API helpers. Copied from the Vite SDK with the
// "use client" directive added. All functions are browser-only.

import type { WorkspaceState, WorkspaceStatus } from "../types";

const DB_NAME = "aipapito-tenant";
const STORE_NAME = "handles";
const HANDLE_KEY = "workspace-root";

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

async function openIdb() {
  const { openDB } = await import("idb");
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function getStoredHandle(): Promise<FileSystemDirectoryHandle | null> {
  if (!isFileSystemAccessSupported()) return null;
  try {
    const db = await openIdb();
    const handle = (await db.get(STORE_NAME, HANDLE_KEY)) as
      | FileSystemDirectoryHandle
      | undefined;
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function saveHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openIdb();
  await db.put(STORE_NAME, handle, HANDLE_KEY);
}

export async function clearStoredHandle(): Promise<void> {
  if (!isFileSystemAccessSupported()) return;
  try {
    const db = await openIdb();
    await db.delete(STORE_NAME, HANDLE_KEY);
  } catch {
    // ignore
  }
}

export async function pickWorkspaceFolder(opts?: {
  startIn?: "documents" | "downloads" | "desktop";
}): Promise<FileSystemDirectoryHandle> {
  if (!isFileSystemAccessSupported()) {
    throw new Error("File System Access API not supported in this browser");
  }
  // @ts-expect-error showDirectoryPicker not in lib.dom yet
  const handle: FileSystemDirectoryHandle = await window.showDirectoryPicker({
    mode: "readwrite",
    startIn: opts?.startIn ?? "documents",
  });
  await saveHandle(handle);
  return handle;
}

export async function verifyHandlePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  // @ts-expect-error queryPermission not in older lib.dom
  const status: PermissionState = await handle.queryPermission({ mode: "readwrite" });
  return status === "granted";
}

export async function requestHandlePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  // @ts-expect-error requestPermission not in older lib.dom
  const status: PermissionState = await handle.requestPermission({ mode: "readwrite" });
  return status === "granted";
}

export async function getWorkspaceState(): Promise<WorkspaceState> {
  if (!isFileSystemAccessSupported()) {
    return { status: "unsupported-browser", rootHandle: null };
  }
  const handle = await getStoredHandle();
  if (!handle) return { status: "no-folder", rootHandle: null };

  const ok = await verifyHandlePermission(handle);
  if (!ok) return { status: "permission-denied", rootHandle: handle };

  return { status: "ready", rootHandle: handle };
}

export async function getOrCreateSubdirectory(
  parent: FileSystemDirectoryHandle,
  name: string,
): Promise<FileSystemDirectoryHandle> {
  return parent.getDirectoryHandle(name, { create: true });
}

export async function writeJsonFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  data: unknown,
): Promise<void> {
  const file = await dir.getFileHandle(filename, { create: true });
  const writable = await file.createWritable();
  await writable.write(JSON.stringify(data, null, 2));
  await writable.close();
}

export async function readJsonFile<T = unknown>(
  dir: FileSystemDirectoryHandle,
  filename: string,
): Promise<T | null> {
  try {
    const handle = await dir.getFileHandle(filename);
    const file = await handle.getFile();
    return JSON.parse(await file.text()) as T;
  } catch {
    return null;
  }
}

export async function writeBlobFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  blob: Blob,
): Promise<void> {
  const file = await dir.getFileHandle(filename, { create: true });
  const writable = await file.createWritable();
  await writable.write(blob);
  await writable.close();
}

export async function listDirectoryEntries(
  dir: FileSystemDirectoryHandle,
): Promise<Array<{ name: string; kind: "file" | "directory" }>> {
  const entries: Array<{ name: string; kind: "file" | "directory" }> = [];
  // @ts-expect-error values() exists at runtime
  for await (const entry of dir.values()) {
    entries.push({ name: entry.name, kind: entry.kind });
  }
  return entries;
}

export type WorkspaceStatusValue = WorkspaceStatus;
