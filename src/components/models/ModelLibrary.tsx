"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { TextInput, Textarea } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { SignedImage } from "@/components/SignedImage";
import { LocalCardImage } from "@/components/LocalCardImage";
import { saveModelProfile } from "@/actions/save-model-profile";
import { uploadReference } from "@/actions/upload-reference";
import { offloadModelToLocal } from "@/actions/offload-model";
import { syncAllModels, type ModelSyncResult } from "@/lib/local-fs";
import { readModelCardBlob } from "@/lib/local-fs/read-card";

export interface ModelRow {
  id: string;
  name: string;
  description: string | null;
  notes_makeup: string | null;
  notes_skin_tone: string | null;
  notes_hair: string | null;
  notes_body_type: string | null;
  notes_luxury_style: string | null;
  face_reference_paths: string[];
  body_reference_paths: string[];
  metadata: { cloud_offloaded?: boolean; offloaded_at?: string } | null;
}

export function ModelLibrary({ initial }: { initial: ModelRow[] }) {
  const [items, setItems] = useState<ModelRow[]>(initial);
  const [editing, setEditing] = useState<Partial<ModelRow> | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<ModelSyncResult | null>(null);
  const [offloadingId, setOffloadingId] = useState<string | null>(null);
  // Per-model local-mirror status. Drives the green/red dot on each card.
  const [localStatus, setLocalStatus] = useState<Record<string, "synced" | "missing" | "unknown">>(
    () => Object.fromEntries(initial.map((m) => [m.id, "unknown"])),
  );

  // Walks every model and probes _models/<slug>/face-card.png locally.
  async function refreshLocalStatus() {
    const next: Record<string, "synced" | "missing" | "unknown"> = {};
    for (const m of items) {
      const face = await readModelCardBlob(m.name, "face");
      next[m.id] = face ? "synced" : "missing";
    }
    setLocalStatus(next);
  }

  // Verify the local mirror exists, then delete the cloud copy.
  async function confirmAndOffload(m: ModelRow) {
    const face = await readModelCardBlob(m.name, "face");
    if (!face) {
      setErr(
        `Can't offload ${m.name}: no local face card found at _models/${slugify(m.name)}/face-card.png. Click "Sync to local" first.`,
      );
      return;
    }
    const ok = window.confirm(
      `Delete the cloud copy of ${m.name}? Your local copy stays. The model can still be used; the app will re-upload the cards from your folder right before each generation.`,
    );
    if (!ok) return;
    setOffloadingId(m.id);
    setErr(null);
    try {
      await offloadModelToLocal({ modelId: m.id, hasLocalCopy: true });
      setItems((xs) =>
        xs.map((x) =>
          x.id === m.id
            ? { ...x, metadata: { ...(x.metadata ?? {}), cloud_offloaded: true } }
            : x,
        ),
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "offload failed");
    } finally {
      setOffloadingId(null);
    }
  }

  function slugify(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 60);
  }

  async function runSync() {
    setSyncing(true);
    try {
      const r = await syncAllModels(
        items.map((m) => ({
          id: m.id,
          name: m.name,
          description: m.description,
          notesLuxuryStyle: m.notes_luxury_style,
          facePaths: m.face_reference_paths,
          bodyPaths: m.body_reference_paths,
        })),
      );
      setLastSync(r);
    } catch (e) {
      console.warn("model sync failed", e);
    } finally {
      setSyncing(false);
    }
  }

  // Silent auto-sync on mount, then probe local status to fill the dots.
  useEffect(() => {
    (async () => {
      await runSync();
      await refreshLocalStatus();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  function newProfile() {
    setEditing({ name: "", face_reference_paths: [], body_reference_paths: [] });
  }

  async function handleUpload(file: File, kind: "face" | "body" = "face") {
    setErr(null);
    try {
      const r = await uploadReference({ kind, filename: file.name, file });
      setEditing((e) => {
        if (!e) return null;
        if (kind === "body") {
          return { ...e, body_reference_paths: [...(e.body_reference_paths ?? []), r.path] };
        }
        return { ...e, face_reference_paths: [...(e.face_reference_paths ?? []), r.path] };
      });
    } catch (err) {
      setErr(err instanceof Error ? err.message : "upload failed");
    }
  }

  function submit() {
    if (!editing?.name) return;
    start(async () => {
      try {
        const r = await saveModelProfile({
          id: editing.id as string | undefined,
          name: editing.name!,
          description: editing.description ?? undefined,
          notesMakeup: editing.notes_makeup ?? undefined,
          notesSkinTone: editing.notes_skin_tone ?? undefined,
          notesHair: editing.notes_hair ?? undefined,
          notesBodyType: editing.notes_body_type ?? undefined,
          notesLuxuryStyle: editing.notes_luxury_style ?? undefined,
          faceReferencePaths: editing.face_reference_paths ?? [],
          bodyReferencePaths: editing.body_reference_paths ?? [],
        });
        const profile = r.profile as ModelRow;
        setItems((xs) => {
          const without = xs.filter((x) => x.id !== profile.id);
          return [profile, ...without];
        });
        setEditing(null);
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : "save failed");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl">Model Library</h1>
          {lastSync?.status === "ok" && (
            <p className="text-xs text-ink-300">
              Synced {lastSync.modelsWritten} models · {lastSync.filesWritten} files to your local folder.
            </p>
          )}
          {lastSync?.status === "no-folder" && (
            <p className="text-xs text-amber-300">
              No local folder picked. Models stay in cloud only until you choose a folder in Settings.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void runSync()} disabled={syncing}>
            {syncing ? "Syncing..." : "Sync to local"}
          </Button>
          <Link href="/models/new">
            <Button>Design with chat</Button>
          </Link>
          <Button variant="secondary" onClick={newProfile}>
            New profile (manual)
          </Button>
        </div>
      </div>

      {err && (
        <div className="rounded border border-red-500 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {err}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {items.map((m) => {
          const offloaded = m.metadata?.cloud_offloaded === true;
          const status = localStatus[m.id] ?? "unknown";
          const dotClass =
            status === "synced"
              ? "bg-emerald-400"
              : status === "missing"
                ? "bg-red-400"
                : "bg-ink-300";
          const dotTitle =
            status === "synced"
              ? "Mirrored to your local folder."
              : status === "missing"
                ? "No local copy found. Click Sync to local."
                : "Checking local folder...";
          return (
            <Card key={m.id}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-serif text-lg">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${dotClass}`}
                    title={dotTitle}
                    aria-label={`local sync status: ${status}`}
                  />
                  {m.name}
                </h2>
                {offloaded && (
                  <span className="rounded bg-gold/20 px-2 py-0.5 text-[10px] uppercase tracking-wide text-gold">
                    Local-only
                  </span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {offloaded ? (
                  <LocalCardImage
                    modelName={m.name}
                    kind="face"
                    alt={`${m.name} face card (local)`}
                    className="aspect-square w-full rounded object-cover"
                  />
                ) : (
                  m.face_reference_paths.slice(0, 3).map((p) => (
                    <SignedImage
                      key={p}
                      bucket="campaign-references"
                      path={p}
                      alt={`${m.name} face ref`}
                      className="aspect-square w-full rounded object-cover"
                    />
                  ))
                )}
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-ink-300">{m.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/models/${m.id}/edit`}>
                  <Button size="sm">Edit with chat</Button>
                </Link>
                <Button size="sm" variant="secondary" onClick={() => setEditing(m)}>
                  Manual edit
                </Button>
                {!offloaded && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void confirmAndOffload(m)}
                    disabled={offloadingId === m.id}
                    title="Delete the cloud copy. Local copy stays. Re-uploads on next use."
                  >
                    {offloadingId === m.id ? "Offloading..." : "Move to local-only"}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {editing && (
        <Card>
          <h2 className="mb-3 font-serif text-lg">
            {editing.id ? "Edit profile" : "New profile"}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm">
              Name
              <TextInput
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.currentTarget.value })}
                className="mt-1"
              />
            </label>
            <label className="text-sm">
              Short label
              <TextInput
                placeholder="One line shown on the card"
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.currentTarget.value })}
                className="mt-1"
              />
            </label>
            <label className="text-sm md:col-span-2">
              Notes
              <Textarea
                rows={4}
                placeholder="Anything the director should know about her aesthetic — palette, vibe, signature styling. Rolled into every shot prompt."
                value={editing.notes_luxury_style ?? ""}
                onChange={(e) =>
                  setEditing({ ...editing, notes_luxury_style: e.currentTarget.value })
                }
                className="mt-1"
              />
              <p className="mt-1 text-xs text-ink-300">
                Skin, hair, makeup, body are captured by the face and body cards. Use this field for editorial direction the cards do not show.
              </p>
            </label>
            <div className="md:col-span-2">
              <p className="text-sm font-medium">Face card / references</p>
              <p className="text-xs text-ink-300">
                1 to 3 images. Best result: a triple-frame face card (front + side + 3/4) generated via the face prompt in SKILL_MODEL_CARD_GENERATION.md.
              </p>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const fs = e.currentTarget.files;
                  if (!fs) return;
                  for (const f of Array.from(fs)) void handleUpload(f, "face");
                  e.currentTarget.value = "";
                }}
                className="mt-2 text-sm"
              />
              <div className="mt-2 grid grid-cols-6 gap-2">
                {editing.face_reference_paths?.map((p) => (
                  <SignedImage
                    key={p}
                    bucket="campaign-references"
                    path={p}
                    alt="face ref"
                    className="aspect-square w-full rounded object-cover"
                  />
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <p className="text-sm font-medium">Body card / references</p>
              <p className="text-xs text-ink-300">
                1 to 2 images. Ideally a dual-frame body card (frontal + side) — face cropped out, focus on silhouette. Passed alongside the face card on every generation as image_2.
              </p>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const fs = e.currentTarget.files;
                  if (!fs) return;
                  for (const f of Array.from(fs)) void handleUpload(f, "body");
                  e.currentTarget.value = "";
                }}
                className="mt-2 text-sm"
              />
              <div className="mt-2 grid grid-cols-6 gap-2">
                {editing.body_reference_paths?.map((p) => (
                  <SignedImage
                    key={p}
                    bucket="campaign-references"
                    path={p}
                    alt="body ref"
                    className="aspect-square w-full rounded object-cover"
                  />
                ))}
              </div>
            </div>
          </div>
          {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
          <div className="mt-4 flex gap-2">
            <Button onClick={submit} disabled={pending || !editing.name}>
              {pending ? "Saving..." : "Save"}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
