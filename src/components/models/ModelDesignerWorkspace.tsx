"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { SignedImage } from "@/components/SignedImage";
import { useOpenAiKey, useReplicateKey } from "@/hooks/useApiKey";
import { uploadReference } from "@/actions/upload-reference";
import { saveModelProfile } from "@/actions/save-model-profile";
import { clearDesignerHistory } from "@/actions/designer-chat-history";
import { MessageList } from "@/components/chat/MessageList";

type CardKind = "face" | "body";

interface CardPaths {
  facePath: string | null;
  bodyPath: string | null;
  savedProfileId: string | null;
}

// Walks every chat message, looking for tool results that emitted a path.
// The most recent face / body / save tool results win.
function extractCardsFromMessages(messages: UIMessage[]): CardPaths {
  let facePath: string | null = null;
  let bodyPath: string | null = null;
  let savedProfileId: string | null = null;
  for (const m of messages) {
    for (const part of m.parts) {
      if (!part.type.startsWith("tool-")) continue;
      const state = (part as { state?: string }).state;
      if (state !== "output-available" && state !== "result") continue;
      const output = (part as { output?: unknown }).output;
      if (!output || typeof output !== "object") continue;
      const o = output as { ok?: boolean; kind?: string; path?: string; profileId?: string };
      if (o.ok !== true) continue;
      if (o.kind === "face" && o.path) facePath = o.path;
      if (o.kind === "body" && o.path) bodyPath = o.path;
      if (o.profileId) savedProfileId = o.profileId;
    }
  }
  return { facePath, bodyPath, savedProfileId };
}

export interface ModelDesignerWorkspaceProps {
  sessionKey: string;
  initialMessages: UIMessage[];
  existingProfile?: {
    id: string;
    name: string;
    facePaths: string[];
    bodyPaths: string[];
  };
}

export function ModelDesignerWorkspace({
  sessionKey,
  initialMessages,
  existingProfile,
}: ModelDesignerWorkspaceProps) {
  const router = useRouter();
  const { apiKey: openAiKey, hydrated: openAiHydrated } = useOpenAiKey();
  const { apiKey: replicateKey, hydrated: replicateHydrated } = useReplicateKey();
  const [draft, setDraft] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pendingInspiration, setPendingInspiration] = useState<{ kind: CardKind; path: string }[]>(
    [],
  );
  const [pendingKind, setPendingKind] = useState<CardKind>("face");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/model-designer",
        body: () => ({
          replicateKey:
            typeof window !== "undefined" ? localStorage.getItem("lcs.replicate_key") ?? "" : "",
          openAiKey:
            typeof window !== "undefined" ? localStorage.getItem("lcs.openai_key") ?? "" : "",
          sessionKey,
          profileId: existingProfile?.id,
        }),
      }),
    [sessionKey, existingProfile?.id],
  );

  const { messages, sendMessage, status, error } = useChat({ transport, messages: initialMessages });

  // If editing, seed face / body card panels from the existing profile until
  // the AI generates new ones in this session.
  const cardsFromMessages = extractCardsFromMessages(messages);
  const cards: CardPaths = {
    facePath: cardsFromMessages.facePath ?? existingProfile?.facePaths?.[0] ?? null,
    bodyPath: cardsFromMessages.bodyPath ?? existingProfile?.bodyPaths?.[0] ?? null,
    savedProfileId: cardsFromMessages.savedProfileId,
  };

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (cards.savedProfileId) {
      // Once the AI calls save_to_library successfully, send the member to the
      // model library so they see their new model.
      const t = setTimeout(() => router.push("/models"), 1500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [cards.savedProfileId, router]);

  function canSend() {
    return openAiKey && replicateKey && draft.trim().length > 0 && status !== "streaming";
  }

  function send() {
    if (!canSend()) return;
    setUiError(null);
    void sendMessage({ text: draft.trim() });
    setDraft("");
  }

  // Manual save shortcut. Lets the member persist the model without waiting
  // for the casting director to call save_to_library. Useful safety net.
  const [manualName, setManualName] = useState(existingProfile?.name ?? "");
  const [saving, setSaving] = useState(false);

  async function manualSave() {
    if (!cards.facePath) return;
    if (!manualName.trim()) {
      setUiError("Give the model a name first.");
      return;
    }
    setSaving(true);
    setUiError(null);
    try {
      await saveModelProfile({
        id: existingProfile?.id,
        name: manualName.trim(),
        faceReferencePaths: [cards.facePath],
        bodyReferencePaths: cards.bodyPath ? [cards.bodyPath] : [],
      });
      // Fresh-design sessions wipe their history on save. Edit sessions keep it.
      if (!existingProfile && sessionKey) {
        try {
          await clearDesignerHistory({ sessionKey });
        } catch {
          /* non-fatal */
        }
      }
      router.push("/models");
    } catch (e) {
      setUiError(e instanceof Error ? e.message : "save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUiError(null);
    try {
      const newPaths: string[] = [];
      for (const f of Array.from(files)) {
        const r = await uploadReference({ kind: pendingKind, filename: f.name, file: f });
        newPaths.push(r.path);
        setPendingInspiration((cur) => [...cur, { kind: pendingKind, path: r.path }]);
      }
      const list = newPaths.map((p) => `- ${p}`).join("\n");
      await sendMessage({
        text: `[Inspiration uploaded] kind=${pendingKind}\n${list}\n\nUse these as inspiration_paths in the next generate_${pendingKind}_card call.`,
      });
    } catch (e) {
      setUiError(e instanceof Error ? e.message : "upload failed");
    } finally {
      setUploading(false);
    }
  }

  if (!openAiHydrated || !replicateHydrated) return null;

  return (
    <div className="grid h-[calc(100vh-140px)] grid-cols-1 gap-4 lg:grid-cols-[1fr_400px]">
      <div className="flex h-full flex-col rounded-lg border border-ink-500 bg-ink-700/30">
        <div className="flex items-center justify-between border-b border-ink-500 px-4 py-3">
          <div>
            <h1 className="font-serif text-xl">
              {existingProfile ? `Edit ${existingProfile.name}` : "Design a new model"}
            </h1>
            <p className="text-xs text-ink-300">
              {existingProfile
                ? "Casting director knows the existing profile. Tell it what to change."
                : "Casting director (gpt-5) builds the model with you. Two cards saved when you approve."}
            </p>
          </div>
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
          {(!openAiKey || !replicateKey) && (
            <p className="rounded border border-amber-500 bg-amber-500/10 p-3 text-sm">
              Add your OpenAI + Replicate keys in{" "}
              <a href="/settings" className="underline">
                Settings
              </a>{" "}
              to start.
            </p>
          )}
          {messages.length === 0 && (
            <div className="rounded-lg bg-ink-700/50 p-4 text-sm text-ink-100">
              <span className="text-gold">Casting director: </span>
              {existingProfile
                ? `${existingProfile.name} is loaded. What do you want to change?`
                : `Who do you want to cast? Describe your model in a sentence — age, vibe, look. I'll ask follow-ups, generate a face card and body card, and save her to your library.`}
            </div>
          )}
          <MessageList messages={messages} />
          {status === "streaming" && (
            <p className="text-sm text-ink-300">Casting director is thinking...</p>
          )}
          {error && (
            <p className="rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300">
              {error.message}
            </p>
          )}
          {uiError && (
            <p className="rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300">
              {uiError}
            </p>
          )}
        </div>

        <div className="border-t border-ink-500 px-4 py-3">
          <div
            className="space-y-2"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFiles(e.dataTransfer.files);
            }}
          >
            <div className="flex items-center gap-2 text-xs text-ink-300">
              Attach as
              <label className="ml-1">
                <input
                  type="radio"
                  checked={pendingKind === "face"}
                  onChange={() => setPendingKind("face")}
                />
                <span className="ml-1">face inspo</span>
              </label>
              <label>
                <input
                  type="radio"
                  checked={pendingKind === "body"}
                  onChange={() => setPendingKind("body")}
                />
                <span className="ml-1">body inspo</span>
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const fs = e.currentTarget.files;
                  void handleFiles(fs);
                  e.currentTarget.value = "";
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                title="Attach inspiration"
              >
                {uploading ? "…" : "📎"}
              </Button>
              <TextInput
                placeholder="Describe the model you want to cast..."
                value={draft}
                onChange={(e) => setDraft(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <Button onClick={send} disabled={!canSend()}>
                Send
              </Button>
            </div>
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <Card>
          <h2 className="font-serif text-base">Face card</h2>
          {cards.facePath ? (
            <SignedImage
              path={cards.facePath}
              bucket="campaign-references"
              alt="face card"
              className="mt-2 w-full rounded"
            />
          ) : (
            <p className="mt-2 text-sm text-ink-300">Not generated yet.</p>
          )}
        </Card>

        <Card>
          <h2 className="font-serif text-base">Body card</h2>
          {cards.bodyPath ? (
            <SignedImage
              path={cards.bodyPath}
              bucket="campaign-references"
              alt="body card"
              className="mt-2 w-full rounded"
            />
          ) : (
            <p className="mt-2 text-sm text-ink-300">Not generated yet.</p>
          )}
        </Card>

        {pendingInspiration.length > 0 && (
          <Card>
            <h2 className="font-serif text-base">Your inspiration uploads</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {pendingInspiration.map((u) => (
                <SignedImage
                  key={u.path}
                  path={u.path}
                  bucket="campaign-references"
                  alt={u.kind}
                  className="aspect-square w-full rounded object-cover"
                />
              ))}
            </div>
          </Card>
        )}

        {cards.savedProfileId && (
          <Card>
            <p className="text-sm text-gold">Model saved. Sending you to the library…</p>
          </Card>
        )}

        {cards.facePath && !cards.savedProfileId && (
          <Card>
            <h2 className="font-serif text-base">
              {existingProfile ? "Save changes" : "Save to library"}
            </h2>
            <p className="mt-1 text-xs text-ink-300">
              {existingProfile
                ? "Updates this model with the current face / body cards."
                : "Quick save without going through the chat. Once saved you can keep working with the model in any campaign."}
            </p>
            <TextInput
              placeholder="Model name"
              value={manualName}
              onChange={(e) => setManualName(e.currentTarget.value)}
              className="mt-3"
            />
            <Button
              className="mt-2 w-full"
              onClick={() => void manualSave()}
              disabled={saving || !manualName.trim() || !cards.facePath}
            >
              {saving ? "Saving..." : existingProfile ? "Save changes" : "Save model"}
            </Button>
          </Card>
        )}
      </aside>
    </div>
  );
}
