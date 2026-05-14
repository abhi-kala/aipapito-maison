"use client";

import { useEffect } from "react";

export function Lightbox({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-6"
    >
      <button
        type="button"
        aria-label="close"
        onClick={onClose}
        className="absolute right-4 top-4 rounded-full bg-ink-700/80 px-3 py-1 text-sm text-cream hover:bg-ink-500"
      >
        ✕ close
      </button>
      <div onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full">
        {children}
      </div>
    </div>
  );
}
