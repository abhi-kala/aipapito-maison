"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SignedImage, SignedVideo } from "@/components/SignedImage";
import { ImageChatPanel } from "@/components/chat-panel/ImageChatPanel";
import { VideoChatPanel } from "@/components/chat-panel/VideoChatPanel";
import { VideoDraftInspector } from "@/components/video-draft-inspector/VideoDraftInspector";
import { lockImage } from "@/actions/lock-image";
import { syncCampaign, type SyncResult } from "@/lib/local-fs";

export interface CampaignImage {
  id: string;
  generation_id: string | null;
  parent_image_id: string | null;
  storage_path: string;
  edit_instruction: string | null;
  is_locked: boolean;
  local_filename: string | null;
  created_at: string;
}

export interface CampaignVideo {
  id: string;
  source_image_id: string;
  parent_video_id: string | null;
  storage_path: string;
  motion_prompt: string;
  camera_prompt: string;
  duration_seconds: number;
  provider: string;
  edit_instruction: string | null;
  local_filename: string | null;
  created_at: string;
}

export interface CampaignProps {
  campaign: {
    id: string;
    title: string;
    local_folder_slug: string | null;
    created_at: string;
  };
  images: CampaignImage[];
  videos: CampaignVideo[];
}

export function CampaignWorkspace({ campaign, images, videos }: CampaignProps) {
  const router = useRouter();
  const [selectedImage, setSelectedImage] = useState<string | null>(images[0]?.id ?? null);
  const [showInspector, setShowInspector] = useState(false);
  const [_, start] = useTransition();
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);

  async function runSync() {
    setSyncing(true);
    try {
      const r = await syncCampaign(campaign, images, videos);
      setLastSync(r);
    } catch (e) {
      setLastSync({
        status: "ok",
        imagesWritten: 0,
        videosWritten: 0,
        referencesWritten: 0,
      });
      console.error("sync failed", e);
    } finally {
      setSyncing(false);
    }
  }

  // Auto-sync once on mount if the workspace handle is ready.
  // Stays silent if no folder is picked.
  useEffect(() => {
    void runSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id, images.length, videos.length]);

  const childrenOf = useMemo(() => {
    const map = new Map<string | null, CampaignImage[]>();
    for (const img of images) {
      const arr = map.get(img.parent_image_id) ?? [];
      arr.push(img);
      map.set(img.parent_image_id, arr);
    }
    return map;
  }, [images]);

  const videosBySource = useMemo(() => {
    const map = new Map<string, CampaignVideo[]>();
    for (const v of videos) {
      const arr = map.get(v.source_image_id) ?? [];
      arr.push(v);
      map.set(v.source_image_id, arr);
    }
    return map;
  }, [videos]);

  function refresh() {
    router.refresh();
  }

  function toggleLock(img: CampaignImage) {
    start(async () => {
      await lockImage({ imageId: img.id, locked: !img.is_locked });
      refresh();
    });
  }

  const selected = images.find((i) => i.id === selectedImage) ?? null;
  const selectedVideos = selected ? videosBySource.get(selected.id) ?? [] : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl">{campaign.title}</h1>
          {campaign.local_folder_slug && (
            <p className="text-xs text-ink-300">local: campaigns/{campaign.local_folder_slug}/</p>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-300">
          {lastSync && lastSync.status === "ok" && (
            <span>
              Synced {lastSync.imagesWritten} images, {lastSync.videosWritten} videos,{" "}
              {lastSync.referencesWritten} refs to disk
            </span>
          )}
          {lastSync && lastSync.status === "no-folder" && (
            <span>
              No local folder. <a className="underline" href="/settings">Pick one</a>.
            </span>
          )}
          {lastSync && lastSync.status === "permission-denied" && (
            <span>
              Folder permission revoked. <a className="underline" href="/settings">Re-grant</a>.
            </span>
          )}
          {lastSync && lastSync.status === "unsupported" && (
            <span>Browser does not support local saving.</span>
          )}
          <Button size="sm" variant="secondary" onClick={() => void runSync()} disabled={syncing}>
            {syncing ? "Syncing..." : "Sync to folder"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <Card>
          <h2 className="mb-3 font-serif text-lg">Image tree</h2>
          <ImageTree
            roots={childrenOf.get(null) ?? []}
            childrenOf={childrenOf}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedImage}
          />
        </Card>

        <div className="space-y-4">
          {selected ? (
            <>
              <Card>
                <SignedImage
                  path={selected.storage_path}
                  alt="selected"
                  className="aspect-square w-full rounded object-cover"
                />
                <p className="mt-2 text-xs text-ink-300">{selected.local_filename}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => toggleLock(selected)}>
                    {selected.is_locked ? "Unlock" : "Lock"}
                  </Button>
                  {selected.is_locked && (
                    <Button size="sm" variant="secondary" onClick={() => setShowInspector(true)}>
                      Make video
                    </Button>
                  )}
                </div>
              </Card>

              <Card>
                <ImageChatPanel
                  parentImageId={selected.id}
                  onChild={() => refresh()}
                />
              </Card>

              {showInspector && (
                <VideoDraftInspector
                  sourceImageId={selected.id}
                  onCreated={() => {
                    setShowInspector(false);
                    refresh();
                  }}
                  onCancel={() => setShowInspector(false)}
                />
              )}

              {selectedVideos.length > 0 && (
                <Card>
                  <h2 className="mb-3 font-serif text-lg">Videos from this image</h2>
                  <ul className="space-y-4">
                    {selectedVideos.map((v) => (
                      <li key={v.id} className="space-y-2">
                        <SignedVideo
                          path={v.storage_path}
                          className="aspect-video w-full rounded bg-ink-700/40"
                        />
                        <p className="text-xs text-ink-300">
                          {v.provider} · {v.duration_seconds}s · {v.local_filename}
                        </p>
                        <details className="text-xs">
                          <summary className="cursor-pointer text-ink-300">View prompt</summary>
                          <p className="mt-1">Motion: {v.motion_prompt}</p>
                          <p>Camera: {v.camera_prompt}</p>
                        </details>
                        <VideoChatPanel parentVideoId={v.id} onChild={() => refresh()} />
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <p className="text-sm text-ink-300">No images yet. Run a generation.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function ImageTree({
  roots,
  childrenOf,
  selectedId,
  onSelect,
}: {
  roots: CampaignImage[];
  childrenOf: Map<string | null, CampaignImage[]>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="space-y-3">
      {roots.map((img) => (
        <Node
          key={img.id}
          img={img}
          childrenOf={childrenOf}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </ul>
  );
}

function Node({
  img,
  childrenOf,
  selectedId,
  onSelect,
}: {
  img: CampaignImage;
  childrenOf: Map<string | null, CampaignImage[]>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const kids = childrenOf.get(img.id) ?? [];
  const active = selectedId === img.id;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(img.id)}
        className={`flex w-full items-center gap-3 rounded-md border p-2 text-left text-sm ${
          active ? "border-gold bg-ink-700/40" : "border-ink-500"
        }`}
      >
        <SignedImage
          path={img.storage_path}
          alt={img.id}
          className="h-14 w-14 rounded object-cover"
        />
        <span className="flex-1">
          <span className="font-medium">{img.local_filename ?? img.id.slice(0, 6)}</span>
          {img.is_locked && <span className="ml-2 text-xs text-gold">locked</span>}
          {img.edit_instruction && (
            <span className="ml-2 text-xs text-ink-300">“{img.edit_instruction}”</span>
          )}
        </span>
      </button>
      {kids.length > 0 && (
        <ul className="ml-6 mt-2 space-y-2 border-l border-ink-500 pl-4">
          {kids.map((k) => (
            <Node
              key={k.id}
              img={k}
              childrenOf={childrenOf}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
