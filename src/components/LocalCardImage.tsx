"use client";

import { useEffect, useState } from "react";
import { readModelCardBlob } from "@/lib/local-fs/read-card";

export function LocalCardImage({
  modelName,
  kind,
  alt,
  className,
}: {
  modelName: string;
  kind: "face" | "body";
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let revoke: string | null = null;
    let cancelled = false;
    (async () => {
      const blob = await readModelCardBlob(modelName, kind);
      if (cancelled) return;
      if (!blob) {
        setUrl(null);
        return;
      }
      const u = URL.createObjectURL(blob);
      revoke = u;
      setUrl(u);
    })();
    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [modelName, kind]);

  if (!url) {
    return (
      <div
        className={
          className ?? "aspect-square w-full bg-ink-700/40 grid place-items-center text-[10px] text-ink-300"
        }
        aria-label={alt}
      >
        local-only
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} />;
}
