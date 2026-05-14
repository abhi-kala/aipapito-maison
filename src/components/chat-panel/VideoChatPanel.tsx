"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/Input";
import { useApiKey } from "@/hooks/useApiKey";
import { tweakVideo } from "@/actions/tweak-video";

export function VideoChatPanel({
  parentVideoId,
  onChild,
}: {
  parentVideoId: string;
  onChild: (videoId: string) => void;
}) {
  const { apiKey } = useApiKey();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function send() {
    if (!apiKey) {
      setErr("Add your API key in Settings first.");
      return;
    }
    start(async () => {
      try {
        const r = await tweakVideo({ parentVideoId, instruction: text, apiKey });
        onChild(r.video.id);
        setText("");
      } catch (e) {
        setErr(e instanceof Error ? e.message : "tweak failed");
      }
    });
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Tweak this video</p>
      <div className="flex gap-2">
        <TextInput
          placeholder="slower head turn"
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        <Button onClick={send} disabled={pending || !text.trim()}>
          {pending ? "..." : "Send"}
        </Button>
      </div>
      {err && <p className="text-sm text-red-400">{err}</p>}
    </div>
  );
}
