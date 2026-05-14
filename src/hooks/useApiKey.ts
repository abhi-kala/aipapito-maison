"use client";

import { useCallback, useEffect, useState } from "react";

// Two API keys live in localStorage:
//   lcs.replicate_key  → image + video providers via Replicate
//   lcs.openai_key     → chat (the creative director) via OpenAI
// Neither is ever sent to our server except in the body of a Server Action /
// route handler invocation. Never logged. Never written to Postgres.
//
// `useApiKey()` keeps backward-compat with earlier callers and aliases the
// Replicate key. New callers should use `useReplicateKey` / `useOpenAiKey`.

const REPLICATE_KEY = "lcs.replicate_key";
const OPENAI_KEY = "lcs.openai_key";
const EVOLINK_KEY = "lcs.evolink_key";
const LEGACY_KEY = "lcs.api_key";

function useStoredKey(storageKey: string, legacy?: string) {
  const [apiKey, setApiKeyState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const readCurrent = useCallback(() => {
    try {
      let v = localStorage.getItem(storageKey);
      if (!v && legacy) {
        const old = localStorage.getItem(legacy);
        if (old) {
          localStorage.setItem(storageKey, old);
          v = old;
        }
      }
      setApiKeyState(v);
    } catch {
      setApiKeyState(null);
    }
  }, [storageKey, legacy]);

  useEffect(() => {
    readCurrent();
    setHydrated(true);

    // Cross-tab updates: Settings saved a key in tab B → tab A learns about it.
    function onStorage(e: StorageEvent) {
      if (e.key === storageKey) setApiKeyState(e.newValue);
    }
    // Same-tab updates: when the window regains focus, re-check (catches the
    // case where the user navigated to /settings, saved a key, and came back).
    function onFocus() {
      readCurrent();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
    };
  }, [storageKey, readCurrent]);

  const setApiKey = useCallback(
    (next: string | null) => {
      if (next) localStorage.setItem(storageKey, next);
      else localStorage.removeItem(storageKey);
      setApiKeyState(next);
    },
    [storageKey],
  );

  return { apiKey, setApiKey, hydrated };
}

export function useReplicateKey() {
  return useStoredKey(REPLICATE_KEY, LEGACY_KEY);
}

export function useOpenAiKey() {
  return useStoredKey(OPENAI_KEY);
}

export function useEvolinkKey() {
  return useStoredKey(EVOLINK_KEY);
}

// Back-compat shim — same shape as before, points at the Replicate key.
export function useApiKey() {
  return useReplicateKey();
}
