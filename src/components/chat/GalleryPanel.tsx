"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SignedImage, SignedVideo } from "@/components/SignedImage";
import { lockImage } from "@/actions/lock-image";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

export interface GalleryImage {
  id: string;
  storage_path: string;
  is_locked: boolean;
  edit_instruction: string | null;
  local_filename: string | null;
}

export interface GalleryVideo {
  id: string;
  storage_path: string;
  motion_prompt: string;
  camera_prompt: string;
  duration_seconds: number;
  provider: string;
  local_filename: string | null;
}

export function GalleryPanel({
  images,
  videos,
}: {
  images: GalleryImage[];
  videos: GalleryVideo[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"images" | "videos">("images");

  async function toggleLock(img: GalleryImage) {
    await lockImage({ imageId: img.id, locked: !img.is_locked });
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-ink-500 px-3 py-2">
        <TabButton active={tab === "images"} onClick={() => setTab("images")}>
          Images ({images.length})
        </TabButton>
        <TabButton active={tab === "videos"} onClick={() => setTab("videos")}>
          Videos ({videos.length})
        </TabButton>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {tab === "images" ? (
          images.length === 0 ? (
            <p className="text-sm text-ink-300">No images yet. Ask the chat to generate one.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {images.map((img) => (
                <div key={img.id} className="space-y-2">
                  <SignedImage
                    path={img.storage_path}
                    alt={img.id}
                    className="aspect-square w-full rounded object-cover"
                  />
                  <p className="text-[10px] text-ink-300">
                    {img.local_filename ?? img.id.slice(0, 6)}
                    {img.is_locked && <span className="ml-2 text-gold">locked</span>}
                  </p>
                  <Button
                    size="sm"
                    variant={img.is_locked ? "secondary" : "primary"}
                    className="w-full"
                    onClick={() => void toggleLock(img)}
                  >
                    {img.is_locked ? "Unlock" : "Lock for video"}
                  </Button>
                </div>
              ))}
            </div>
          )
        ) : videos.length === 0 ? (
          <p className="text-sm text-ink-300">No videos yet. Lock an image first.</p>
        ) : (
          <div className="space-y-4">
            {videos.map((v) => (
              <div key={v.id} className="space-y-1">
                <SignedVideo path={v.storage_path} className="aspect-video w-full rounded" />
                <p className="text-[10px] text-ink-300">
                  {v.provider} · {v.duration_seconds}s
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({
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
        "rounded-md px-3 py-1.5 text-sm transition",
        active ? "bg-ink-700 text-cream" : "text-ink-300 hover:text-ink-100",
      )}
    >
      {children}
    </button>
  );
}
