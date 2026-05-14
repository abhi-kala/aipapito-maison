"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { TextInput, Textarea } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { useApiKey } from "@/hooks/useApiKey";
import { createCampaign } from "@/actions/create-campaign";
import { generateStills } from "@/actions/generate-stills";
import { uploadReference } from "@/actions/upload-reference";

export interface ModelOption {
  id: string;
  name: string;
}

export function GenerateForm({ models }: { models: ModelOption[] }) {
  const router = useRouter();
  const { apiKey } = useApiKey();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [modelId, setModelId] = useState(models[0]?.id ?? "");
  const [scene, setScene] = useState("");
  const [provider, setProvider] = useState<
    "nano-banana-pro" | "openai-gpt-image-1" | "replicate-gpt-image-2"
  >("nano-banana-pro");
  const [productPath, setProductPath] = useState<string | null>(null);
  const [scenePath, setScenePath] = useState<string | null>(null);

  async function upload(kind: "product" | "scene", file: File) {
    setErr(null);
    try {
      const r = await uploadReference({ kind, filename: file.name, file });
      if (kind === "product") setProductPath(r.path);
      else setScenePath(r.path);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "upload failed");
    }
  }

  function submit() {
    if (!apiKey) {
      setErr("Add your API key in Settings first.");
      return;
    }
    if (!modelId) {
      setErr("Create a model profile first.");
      return;
    }
    start(async () => {
      try {
        const campaign = await createCampaign({ title: title || "Untitled" });
        await generateStills({
          campaignId: campaign.id,
          modelProfileId: modelId,
          sceneDescription: scene,
          productReferencePath: productPath,
          sceneReferencePath: scenePath,
          provider,
          apiKey,
        });
        router.push(`/campaigns/${campaign.id}`);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "generation failed");
      }
    });
  }

  return (
    <Card>
      <h1 className="font-serif text-2xl">New campaign</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm">
          Campaign title
          <TextInput
            placeholder="Mallorca rooftop"
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            className="mt-1"
          />
        </label>

        <label className="text-sm">
          Model
          <select
            value={modelId}
            onChange={(e) => setModelId(e.currentTarget.value)}
            className="mt-1 w-full rounded-md bg-ink-700 px-3 py-2 text-sm"
          >
            {models.length === 0 && <option value="">No models yet</option>}
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          Product reference (optional)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void upload("product", f);
            }}
            className="mt-2 block w-full text-sm"
          />
          {productPath && <span className="text-xs text-ink-300">Saved.</span>}
        </label>

        <label className="text-sm">
          Scene reference (optional)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void upload("scene", f);
            }}
            className="mt-2 block w-full text-sm"
          />
          {scenePath && <span className="text-xs text-ink-300">Saved.</span>}
        </label>

        <label className="text-sm md:col-span-2">
          Scene description
          <Textarea
            rows={3}
            value={scene}
            placeholder="Aria holding the bottle on a Mallorca rooftop at golden hour, linen kaftan, ocean behind, lens flare."
            onChange={(e) => setScene(e.currentTarget.value)}
            className="mt-1"
          />
        </label>

        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-sm">Provider</legend>
          <label className="mr-4 text-sm">
            <input
              type="radio"
              name="provider"
              value="nano-banana-pro"
              checked={provider === "nano-banana-pro"}
              onChange={() => setProvider("nano-banana-pro")}
            />
            <span className="ml-2">Nano Banana Pro</span>
          </label>
          <label className="mr-4 text-sm">
            <input
              type="radio"
              name="provider"
              value="replicate-gpt-image-2"
              checked={provider === "replicate-gpt-image-2"}
              onChange={() => setProvider("replicate-gpt-image-2")}
            />
            <span className="ml-2">gpt-image-2 (Replicate)</span>
          </label>
          <label className="text-sm">
            <input
              type="radio"
              name="provider"
              value="openai-gpt-image-1"
              checked={provider === "openai-gpt-image-1"}
              onChange={() => setProvider("openai-gpt-image-1")}
            />
            <span className="ml-2">OpenAI gpt-image-1 (needs OpenAI key)</span>
          </label>
        </fieldset>
      </div>
      {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
      <div className="mt-5">
        <Button onClick={submit} disabled={pending || !scene.trim()}>
          {pending ? "Generating..." : "Generate 1 image (test mode)"}
        </Button>
      </div>
    </Card>
  );
}
