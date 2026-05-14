"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput, Textarea } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { useApiKey } from "@/hooks/useApiKey";
import { composeVideoPrompt } from "@/actions/compose-video-prompt";
import { generateVideo } from "@/actions/generate-video";
import type { VideoProviderKey } from "@/lib/ai";

const PROVIDERS: Array<{ key: VideoProviderKey; label: string }> = [
  { key: "seedance-2", label: "Seedance 2" },
  { key: "wan21-i2v", label: "Wan2.1 I2V" },
  { key: "kling", label: "Kling" },
  { key: "hailuo", label: "Hailuo" },
];

export function VideoDraftInspector({
  sourceImageId,
  onCreated,
  onCancel,
}: {
  sourceImageId: string;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const { apiKey } = useApiKey();
  const [provider, setProvider] = useState<VideoProviderKey>("seedance-2");
  const [intent, setIntent] = useState("");
  const [motion, setMotion] = useState("");
  const [camera, setCamera] = useState("");
  const [duration, setDuration] = useState<number>(5);
  const [allowedDurations, setAllowedDurations] = useState<number[]>([5, 10]);
  const [drafting, startDraft] = useTransition();
  const [generating, startGen] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    startDraft(async () => {
      try {
        const r = await composeVideoPrompt({ sourceImageId, intent, provider });
        setMotion(r.motionPrompt);
        setCamera(r.cameraPrompt);
        setDuration(r.durationSeconds);
        setAllowedDurations(r.allowedDurations);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "draft failed");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  function regenerateFromIntent() {
    startDraft(async () => {
      try {
        const r = await composeVideoPrompt({ sourceImageId, intent, provider });
        setMotion(r.motionPrompt);
        setCamera(r.cameraPrompt);
        setDuration(r.durationSeconds);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "draft failed");
      }
    });
  }

  function submit() {
    if (!apiKey) {
      setErr("Add your API key in Settings first.");
      return;
    }
    startGen(async () => {
      try {
        await generateVideo({
          sourceImageId,
          provider,
          motionPrompt: motion,
          cameraPrompt: camera,
          durationSeconds: duration,
          apiKey,
        });
        onCreated();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "video generation failed");
      }
    });
  }

  return (
    <Card>
      <h2 className="font-serif text-lg">Video draft</h2>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <label>Model</label>
        {PROVIDERS.map((p) => (
          <label key={p.key} className="mr-2">
            <input
              type="radio"
              checked={provider === p.key}
              onChange={() => setProvider(p.key)}
            />
            <span className="ml-1">{p.label}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <label>Length</label>
        {allowedDurations.map((d) => (
          <label key={d}>
            <input
              type="radio"
              checked={duration === d}
              onChange={() => setDuration(d)}
            />
            <span className="ml-1">{d}s</span>
          </label>
        ))}
      </div>

      <label className="mt-4 block text-sm">
        Intent (optional, plain English)
        <TextInput
          placeholder="she turns toward camera, push in"
          value={intent}
          onChange={(e) => setIntent(e.currentTarget.value)}
          className="mt-1"
        />
      </label>
      <Button size="sm" variant="secondary" className="mt-2" onClick={regenerateFromIntent}>
        Regenerate prompt from intent
      </Button>

      <label className="mt-4 block text-sm">
        Motion sentence
        <Textarea
          rows={2}
          value={motion}
          onChange={(e) => setMotion(e.currentTarget.value)}
          className="mt-1"
        />
      </label>
      <label className="mt-3 block text-sm">
        Camera sentence
        <Textarea
          rows={2}
          value={camera}
          onChange={(e) => setCamera(e.currentTarget.value)}
          className="mt-1"
        />
      </label>

      <p className="mt-2 text-xs text-ink-300">
        Keep it to one motion sentence plus one camera sentence. Identity preservation and negatives
        are added on the server and never shown here.
      </p>

      {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      <div className="mt-4 flex gap-2">
        <Button onClick={submit} disabled={drafting || generating || !motion || !camera}>
          {generating ? "Generating..." : "Generate video"}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Card>
  );
}
