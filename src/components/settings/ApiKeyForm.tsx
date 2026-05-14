"use client";

import { useState } from "react";
import { useReplicateKey, useOpenAiKey, useEvolinkKey } from "@/hooks/useApiKey";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/Input";

function maskKey(k: string): string {
  return k.length <= 8 ? "•••" : `${k.slice(0, 4)}…${k.slice(-4)}`;
}

function KeyRow({
  label,
  hint,
  placeholder,
  current,
  hydrated,
  onSave,
  onClear,
}: {
  label: string;
  hint: string;
  placeholder: string;
  current: string | null;
  hydrated: boolean;
  onSave: (v: string) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState("");
  if (!hydrated) return null;

  if (current) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-sm text-ink-300">{maskKey(current)} (this browser only)</p>
        <Button variant="danger" size="sm" onClick={onClear}>
          Forget key
        </Button>
      </div>
    );
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.trim().length >= 20) onSave(draft.trim());
      }}
    >
      <label className="block text-sm font-medium">{label}</label>
      <TextInput
        type="password"
        autoComplete="off"
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.currentTarget.value)}
      />
      <p className="text-xs text-ink-300">{hint}</p>
      <Button type="submit" size="sm" disabled={draft.trim().length < 20}>
        Save
      </Button>
    </form>
  );
}

export function ApiKeyForm() {
  const replicate = useReplicateKey();
  const openai = useOpenAiKey();
  const evolink = useEvolinkKey();

  return (
    <div className="space-y-6">
      <KeyRow
        label="Replicate API key"
        placeholder="r8_..."
        hint="Powers image generation (Nano Banana Pro, gpt-image-2) and the older Replicate video models. Stays on this device. Required."
        current={replicate.apiKey}
        hydrated={replicate.hydrated}
        onSave={(v) => replicate.setApiKey(v)}
        onClear={() => replicate.setApiKey(null)}
      />
      <KeyRow
        label="OpenAI API key"
        placeholder="sk-..."
        hint="Powers the creative-director chat (gpt-5). Stays on this device. Required for the chat workspace."
        current={openai.apiKey}
        hydrated={openai.hydrated}
        onSave={(v) => openai.setApiKey(v)}
        onClear={() => openai.setApiKey(null)}
      />
      <KeyRow
        label="Evolink.ai API key"
        placeholder="sk-..."
        hint="Powers Seedance 2.0 image-to-video (multi-shot + extend). Get one at evolink.ai/dashboard/keys. Stays on this device. Required for video generation."
        current={evolink.apiKey}
        hydrated={evolink.hydrated}
        onSave={(v) => evolink.setApiKey(v)}
        onClear={() => evolink.setApiKey(null)}
      />
    </div>
  );
}
