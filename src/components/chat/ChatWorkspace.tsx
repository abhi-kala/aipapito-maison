"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/Input";
import { useOpenAiKey, useReplicateKey } from "@/hooks/useApiKey";
import { uploadReference } from "@/actions/upload-reference";
import { readModelCardBlob } from "@/lib/local-fs/read-card";
import { MessageList } from "./MessageList";
import { GalleryPanel, type GalleryImage, type GalleryVideo } from "./GalleryPanel";
import { syncCampaign, type SyncResult, type SyncableCampaign } from "@/lib/local-fs";

type RefKind = "face" | "product" | "scene" | "style" | "inspiration";

const KIND_LABELS: Record<RefKind, string> = {
  face: "Face / identity",
  product: "Product",
  scene: "Scene / location",
  style: "Style / mood",
  inspiration: "Just inspiration",
};

const KIND_DESCRIPTIONS: Record<RefKind, string> = {
  face: "The model's face. Identity preserved across all generations.",
  product: "The product to feature (bottle, garment, jewelry). Treated as hero.",
  scene: "A location reference. The space the shot happens in.",
  style: "Visual style or mood reference. Influences look, not identity or content.",
  inspiration: "General mood board. Director may or may not use it.",
};

export interface ChatWorkspaceProps {
  campaign: { id: string; title: string; local_folder_slug: string | null; created_at: string };
  primaryModel: {
    id: string;
    name: string;
    isOffloaded: boolean;
    hasBodyCard: boolean;
  } | null;
  models: Array<{ id: string; name: string }>;
  initialMessages: UIMessage[];
  images: GalleryImage[];
  videos: GalleryVideo[];
  syncImages: Array<{
    id: string;
    parent_image_id: string | null;
    generation_id: string | null;
    storage_path: string;
    local_filename: string | null;
    edit_instruction: string | null;
    is_locked: boolean;
    created_at: string;
  }>;
  syncVideos: Array<{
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
  }>;
}

export function ChatWorkspace({
  campaign,
  primaryModel,
  models,
  initialMessages,
  images,
  videos,
  syncImages,
  syncVideos,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const { apiKey: openAiKey, hydrated: openAiHydrated } = useOpenAiKey();
  const { apiKey: replicateKey, hydrated: replicateHydrated } = useReplicateKey();
  const [draft, setDraft] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uiError, setUiError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pendingKind, setPendingKind] = useState<RefKind>("face");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Pre-flight state for offloaded primary model. Holds the freshly-uploaded
  // temp paths for face / body cards so /api/chat can pass them through to
  // generateStills via the generate_image tool args.
  const [tempFacePaths, setTempFacePaths] = useState<string[]>([]);
  const [tempBodyPaths, setTempBodyPaths] = useState<string[]>([]);
  const [preflightStatus, setPreflightStatus] = useState<
    "idle" | "running" | "ready" | "missing-local" | "failed"
  >("idle");

  // Build the transport once per campaign. Body is a function so each request
  // reads the freshest API keys from localStorage — and the latest temp
  // paths for offloaded models.
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({
          campaignId: campaign.id,
          replicateKey:
            typeof window !== "undefined"
              ? localStorage.getItem("lcs.replicate_key") ?? ""
              : "",
          openAiKey:
            typeof window !== "undefined"
              ? localStorage.getItem("lcs.openai_key") ?? ""
              : "",
          evolinkKey:
            typeof window !== "undefined"
              ? localStorage.getItem("lcs.evolink_key") ?? ""
              : "",
          tempFacePaths,
          tempBodyPaths,
        }),
      }),
    [campaign.id, tempFacePaths, tempBodyPaths],
  );

  const { messages, sendMessage, status, error } = useChat({
    transport,
    messages: initialMessages,
    onFinish: () => {
      router.refresh();
      void doSync();
    },
  });

  async function doSync() {
    try {
      const syncableCampaign: SyncableCampaign = {
        id: campaign.id,
        title: campaign.title,
        local_folder_slug: campaign.local_folder_slug,
        created_at: campaign.created_at,
      };
      const r = await syncCampaign(syncableCampaign, syncImages, syncVideos);
      setLastSync(r);
    } catch (e) {
      console.error("sync failed", e);
    }
  }

  useEffect(() => {
    void doSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id, syncImages.length, syncVideos.length]);

  // If the campaign's primary model is local-only, read its cards from disk
  // and upload them as temp references. The chat passes the resulting paths
  // to generateStills, which uses them in place of the (deleted) cloud cards.
  useEffect(() => {
    if (!primaryModel?.isOffloaded) {
      setPreflightStatus("idle");
      return;
    }
    let cancelled = false;
    (async () => {
      setPreflightStatus("running");
      try {
        const faceBlob = await readModelCardBlob(primaryModel.name, "face");
        if (!faceBlob) {
          if (!cancelled) setPreflightStatus("missing-local");
          return;
        }
        const faceFile = new File([faceBlob], "face-card.png", { type: "image/png" });
        const faceUp = await uploadReference({
          kind: "face",
          filename: `temp-${primaryModel.id}-face.png`,
          file: faceFile,
        });

        const newFacePaths = [faceUp.path];
        const newBodyPaths: string[] = [];
        if (primaryModel.hasBodyCard) {
          const bodyBlob = await readModelCardBlob(primaryModel.name, "body");
          if (bodyBlob) {
            const bodyFile = new File([bodyBlob], "body-card.png", { type: "image/png" });
            const bodyUp = await uploadReference({
              kind: "body",
              filename: `temp-${primaryModel.id}-body.png`,
              file: bodyFile,
            });
            newBodyPaths.push(bodyUp.path);
          }
        }
        if (!cancelled) {
          setTempFacePaths(newFacePaths);
          setTempBodyPaths(newBodyPaths);
          setPreflightStatus("ready");
        }
      } catch (e) {
        console.error("offload pre-flight failed:", e);
        if (!cancelled) setPreflightStatus("failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [primaryModel?.id, primaryModel?.isOffloaded, primaryModel?.name, primaryModel?.hasBodyCard]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  // Seed an initial system-style hint into the chat with the available models.
  // This is just the first AI greeting that displays — not a real assistant turn.
  const greeting = models.length
    ? `Welcome. Tell me what you want to shoot. Your model profiles: ${models.map((m) => m.name).join(", ")}. Drop a reference photo any time.`
    : `Welcome. You don't have any model profiles yet. Add one in Models first, then come back and tell me your vision.`;

  function canSend() {
    return openAiKey && replicateKey && draft.trim().length > 0 && status !== "streaming";
  }

  function send() {
    if (!canSend()) return;
    setUiError(null);
    void sendMessage({ text: draft.trim() });
    setDraft("");
  }

  // Files staged here. The kind picker below lets the member tag the batch
  // before anything is uploaded.
  function stageFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUiError(null);
    setPendingFiles((cur) => [...cur, ...Array.from(files)]);
  }

  function removePendingFile(index: number) {
    setPendingFiles((cur) => cur.filter((_, i) => i !== index));
  }

  function clearPending() {
    setPendingFiles([]);
  }

  async function confirmPendingUpload() {
    if (pendingFiles.length === 0) return;
    setUploading(true);
    setUiError(null);
    try {
      const uploaded: Array<{ filename: string; path: string }> = [];
      for (const f of pendingFiles) {
        const r = await uploadReference({ kind: pendingKind, filename: f.name, file: f });
        uploaded.push({ filename: f.name, path: r.path });
      }
      const lines = uploaded.map(
        (u) => `- ${u.filename} (path: ${u.path})`,
      );
      await sendMessage({
        text: `[Reference uploaded] kind=${pendingKind} (${KIND_LABELS[pendingKind]})\n${lines.join("\n")}\n\nTreat these as ${pendingKind} references. Use them in the appropriate slot when calling generate_image / tweak_image.`,
      });
      clearPending();
    } catch (e) {
      setUiError(e instanceof Error ? e.message : "upload failed");
    } finally {
      setUploading(false);
    }
  }

  if (!openAiHydrated || !replicateHydrated) return null;

  return (
    <div className="grid h-[calc(100vh-140px)] grid-cols-1 gap-4 lg:grid-cols-[1fr_400px]">
      <div className="flex h-full flex-col rounded-lg border border-ink-500 bg-ink-700/30">
        <div className="flex items-center justify-between border-b border-ink-500 px-4 py-3">
          <div>
            <h1 className="font-serif text-xl">{campaign.title}</h1>
            <p className="text-xs text-ink-300">
              {campaign.local_folder_slug && `local: ${campaign.local_folder_slug}/`}
              {lastSync?.status === "ok" && (
                <span className="ml-2">
                  Synced {lastSync.imagesWritten + lastSync.videosWritten + lastSync.referencesWritten} files
                </span>
              )}
              {lastSync?.status === "no-folder" && (
                <span className="ml-2 text-amber-300">No local folder picked.</span>
              )}
            </p>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
          {(!openAiKey || !replicateKey) && (
            <p className="rounded border border-amber-500 bg-amber-500/10 p-3 text-sm">
              Add your OpenAI + Replicate keys in <a href="/settings" className="underline">Settings</a> to start.
            </p>
          )}
          {primaryModel?.isOffloaded && (
            <p
              className={
                preflightStatus === "ready"
                  ? "rounded border border-emerald-500 bg-emerald-500/10 p-3 text-sm text-emerald-200"
                  : preflightStatus === "missing-local" || preflightStatus === "failed"
                    ? "rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300"
                    : "rounded border border-amber-500 bg-amber-500/10 p-3 text-sm text-amber-200"
              }
            >
              {preflightStatus === "ready" &&
                `${primaryModel.name} is local-only. Cards re-uploaded for this session. Ready to generate.`}
              {preflightStatus === "running" &&
                `${primaryModel.name} is local-only. Re-uploading cards from your folder...`}
              {preflightStatus === "missing-local" &&
                `${primaryModel.name} is local-only but no local face card found. Open /models, click "Sync to local", then come back.`}
              {preflightStatus === "failed" &&
                `${primaryModel.name}: pre-flight upload failed. Check the browser console.`}
              {preflightStatus === "idle" && `${primaryModel.name} is local-only. Preparing...`}
            </p>
          )}
          {messages.length === 0 && (
            <div className="rounded-lg bg-ink-700/50 p-4 text-sm text-ink-100">
              <span className="text-gold">Director: </span>
              {greeting}
            </div>
          )}
          <MessageList messages={messages} />
          {(status === "streaming" || status === "submitted") && (
            <div className="rounded-lg border border-gold/40 bg-gold/5 px-4 py-3 text-sm text-ink-100">
              <span className="text-gold">Director is working...</span>
              <span className="ml-2 inline-flex">
                <span className="animate-pulse">•</span>
                <span className="animate-pulse" style={{ animationDelay: "200ms" }}>
                  •
                </span>
                <span className="animate-pulse" style={{ animationDelay: "400ms" }}>
                  •
                </span>
              </span>
              <p className="mt-1 text-xs text-ink-300">
                Image generations take 30–60s, video runs 1–5 minutes. Please wait — your next
                message will fire after this one finishes.
              </p>
            </div>
          )}
          {error && (
            <p className="rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300">
              {error.message}
            </p>
          )}
          {uiError && (
            <p className="rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300">
              {uiError}
            </p>
          )}
        </div>

        <div className="border-t border-ink-500 px-4 py-3">
          {pendingFiles.length > 0 && (
            <div className="mb-3 rounded-md border border-ink-500 bg-ink-700/40 p-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-300">
                Tag {pendingFiles.length} {pendingFiles.length === 1 ? "image" : "images"} before sending
              </p>
              <div className="mb-3 flex flex-wrap gap-2">
                {pendingFiles.map((f, i) => (
                  <span
                    key={`${f.name}-${i}`}
                    className="inline-flex items-center gap-1 rounded bg-ink-900 px-2 py-1 text-xs"
                  >
                    {f.name}
                    <button
                      type="button"
                      onClick={() => removePendingFile(i)}
                      className="text-ink-300 hover:text-red-400"
                      title="Remove"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="mb-2 grid grid-cols-2 gap-2 md:grid-cols-5">
                {(Object.keys(KIND_LABELS) as RefKind[]).map((k) => (
                  <label
                    key={k}
                    className={`cursor-pointer rounded border px-2 py-1.5 text-xs transition ${
                      pendingKind === k
                        ? "border-gold bg-gold/10 text-cream"
                        : "border-ink-500 text-ink-300 hover:border-ink-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="ref-kind"
                      value={k}
                      checked={pendingKind === k}
                      onChange={() => setPendingKind(k)}
                      className="sr-only"
                    />
                    <span className="block font-medium">{KIND_LABELS[k]}</span>
                  </label>
                ))}
              </div>
              <p className="mb-3 text-xs text-ink-300">{KIND_DESCRIPTIONS[pendingKind]}</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={confirmPendingUpload} disabled={uploading}>
                  {uploading ? "Uploading..." : `Upload as ${KIND_LABELS[pendingKind]}`}
                </Button>
                <Button size="sm" variant="ghost" onClick={clearPending} disabled={uploading}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          <div
            className="flex items-center gap-2"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              stageFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                stageFiles(e.currentTarget.files);
                e.currentTarget.value = "";
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Attach a reference image"
            >
              📎
            </Button>
            <TextInput
              placeholder="Tell the director your vision..."
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <Button onClick={send} disabled={!canSend()}>
              Send
            </Button>
          </div>
        </div>
      </div>

      <aside className="rounded-lg border border-ink-500 bg-ink-700/30">
        <GalleryPanel images={images} videos={videos} />
      </aside>
    </div>
  );
}
