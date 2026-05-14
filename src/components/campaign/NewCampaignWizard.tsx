"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { TextInput, Textarea } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { SignedImage } from "@/components/SignedImage";
import { cn } from "@/lib/cn";
import { createCampaign, createCampaignWithNewModel } from "@/actions/create-campaign";
import { uploadReference } from "@/actions/upload-reference";

export interface ModelOption {
  id: string;
  name: string;
  description: string | null;
  notesLuxuryStyle: string | null;
  facePaths: string[];
}

type Mode = "library" | "new";

export function NewCampaignWizard({ models }: { models: ModelOption[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(models.length > 0 ? "library" : "new");
  const [title, setTitle] = useState("");
  const [pickedModelId, setPickedModelId] = useState<string | null>(models[0]?.id ?? null);

  // "Create new" inputs
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newFacePaths, setNewFacePaths] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [pending, start] = useTransition();

  async function uploadFile(file: File) {
    setErr(null);
    try {
      const r = await uploadReference({ kind: "face", filename: file.name, file });
      setNewFacePaths((p) => [...p, r.path]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "upload failed");
    }
  }

  async function uploadAll(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    for (const f of Array.from(files)) {
      await uploadFile(f);
    }
    setUploading(false);
  }

  function submit() {
    setErr(null);
    if (mode === "library") {
      if (!pickedModelId) {
        setErr("Pick a model first.");
        return;
      }
      start(async () => {
        try {
          const campaign = await createCampaign({
            title: title || "Untitled",
            modelProfileId: pickedModelId,
          });
          router.push(`/campaigns/${campaign.id}`);
        } catch (e) {
          setErr(e instanceof Error ? e.message : "could not create campaign");
        }
      });
    } else {
      if (!newName.trim()) {
        setErr("Give the new model a name.");
        return;
      }
      start(async () => {
        try {
          const { campaign } = await createCampaignWithNewModel({
            title: title || "Untitled",
            model: {
              name: newName.trim(),
              description: newDescription.trim() || undefined,
              notesLuxuryStyle: newDescription.trim() || undefined,
              faceReferencePaths: newFacePaths,
            },
          });
          router.push(`/campaigns/${campaign.id}`);
        } catch (e) {
          setErr(e instanceof Error ? e.message : "could not create campaign");
        }
      });
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Start a new campaign</h1>

      <Card>
        <label className="block text-sm">
          Campaign title <span className="text-ink-300">(optional)</span>
          <TextInput
            placeholder="e.g. Mallorca rooftop"
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            className="mt-1"
          />
        </label>
      </Card>

      <div className="flex gap-2">
        <ModeTab active={mode === "library"} onClick={() => setMode("library")}>
          Choose from library ({models.length})
        </ModeTab>
        <ModeTab active={mode === "new"} onClick={() => setMode("new")}>
          Create a model
        </ModeTab>
      </div>

      {mode === "library" ? (
        <Card>
          {models.length === 0 ? (
            <p className="text-sm text-ink-300">
              You have no saved models. Switch to <button className="underline" onClick={() => setMode("new")}>Create a model</button>.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {models.map((m) => {
                const picked = pickedModelId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPickedModelId(m.id)}
                    className={cn(
                      "rounded-md border p-3 text-left transition",
                      picked ? "border-gold bg-ink-700/40" : "border-ink-500 hover:border-ink-300",
                    )}
                  >
                    <div className="grid grid-cols-3 gap-1">
                      {m.facePaths.slice(0, 3).map((p) => (
                        <SignedImage
                          key={p}
                          bucket="campaign-references"
                          path={p}
                          alt={m.name}
                          className="aspect-square w-full rounded object-cover"
                        />
                      ))}
                      {m.facePaths.length === 0 && (
                        <div className="col-span-3 flex h-16 items-center justify-center rounded bg-ink-700/50 text-xs text-ink-300">
                          no face refs
                        </div>
                      )}
                    </div>
                    <p className="mt-2 font-medium">{m.name}</p>
                    {m.description && (
                      <p className="line-clamp-2 text-xs text-ink-300">{m.description}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm">
              Model name
              <TextInput
                placeholder="e.g. Aria"
                value={newName}
                onChange={(e) => setNewName(e.currentTarget.value)}
                className="mt-1"
              />
            </label>
            <div className="text-sm">
              Inspiration / face references (1 to 3)
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const fs = e.currentTarget.files;
                  void uploadAll(fs);
                  e.currentTarget.value = "";
                }}
                className="mt-2 block w-full text-xs"
              />
              {newFacePaths.length > 0 && (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {newFacePaths.map((p) => (
                    <SignedImage
                      key={p}
                      bucket="campaign-references"
                      path={p}
                      alt="face ref"
                      className="aspect-square w-full rounded object-cover"
                    />
                  ))}
                </div>
              )}
              {uploading && <p className="text-xs text-ink-300">uploading...</p>}
            </div>
            <label className="text-sm md:col-span-2">
              Describe the character
              <Textarea
                rows={4}
                placeholder="Mediterranean editorial, late 20s. Long dark waves, warm olive skin, glossy lip, gold jewelry. Bottega minimal style. Tall and slim."
                value={newDescription}
                onChange={(e) => setNewDescription(e.currentTarget.value)}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-ink-300">
                This text is saved to the model profile and rolled into every shot for this campaign.
              </p>
            </label>
          </div>
        </Card>
      )}

      {err && <p className="text-sm text-red-400">{err}</p>}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.push("/dashboard")}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={pending}>
          {pending ? "Creating..." : "Open campaign"}
        </Button>
      </div>
    </div>
  );
}

function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-md px-4 py-2 text-sm transition",
        active ? "bg-gold text-ink-900" : "bg-ink-700/50 text-ink-100 hover:bg-ink-700",
      )}
    >
      {children}
    </button>
  );
}
