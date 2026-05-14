"use client";

import { useEffect, useState } from "react";
import { getSignedUrls } from "@/actions/get-signed-urls";
import { Lightbox } from "./Lightbox";

export function SignedImage({
  path,
  bucket = "campaign-outputs",
  alt,
  className,
  zoomable = true,
}: {
  path: string;
  bucket?: "campaign-references" | "campaign-outputs";
  alt: string;
  className?: string;
  zoomable?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await getSignedUrls({ bucket, paths: [path] });
        if (!cancelled) setUrl(r[0]?.url ?? null);
      } catch {
        if (!cancelled) setUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bucket, path]);

  if (!url) {
    return <div className={className ?? "aspect-square w-full bg-ink-700/40"} aria-label={alt} />;
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        className={`${className ?? ""} ${zoomable ? "cursor-zoom-in" : ""}`}
        onClick={() => zoomable && setOpen(true)}
      />
      {zoomable && (
        <Lightbox open={open} onClose={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} className="max-h-[90vh] max-w-[90vw] object-contain" />
        </Lightbox>
      )}
    </>
  );
}

export function SignedVideo({
  path,
  className,
}: {
  path: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await getSignedUrls({ bucket: "campaign-outputs", paths: [path] });
        if (!cancelled) setUrl(r[0]?.url ?? null);
      } catch {
        if (!cancelled) setUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [path]);
  if (!url) return <div className={className ?? "aspect-video w-full bg-ink-700/40"} />;
  return <video controls src={url} className={className} />;
}
