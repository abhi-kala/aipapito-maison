"use client";

import { type UIMessage } from "ai";
import { cn } from "@/lib/cn";
import { SignedImage, SignedVideo } from "@/components/SignedImage";

function toolBadge(name: string) {
  return name.replace(/_/g, " ");
}

export function MessageList({ messages }: { messages: UIMessage[] }) {
  return (
    <div className="space-y-4">
      {messages.map((m) => (
        <Message key={m.id} message={m} />
      ))}
    </div>
  );
}

function Message({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-lg px-4 py-3 text-sm leading-relaxed",
          isUser ? "bg-gold/20 text-cream" : "bg-ink-700/50 text-ink-100",
        )}
      >
        {message.parts.map((part, idx) => {
          if (part.type === "text") {
            return (
              <p key={idx} className="whitespace-pre-wrap">
                {part.text}
              </p>
            );
          }
          if (part.type.startsWith("tool-")) {
            const toolName = part.type.replace(/^tool-/, "");
            const state = (part as { state?: string }).state;
            const output = (part as { output?: unknown }).output;
            const running = !(state === "output-available" || state === "result");
            const failed = state === "output-error" || isOutputError(output);
            return (
              <div
                key={idx}
                className="mt-2 rounded border border-ink-500 bg-ink-900/60 px-3 py-2 text-xs"
              >
                <p className="font-medium text-gold">{toolBadge(toolName)}</p>
                {running ? (
                  <p className="text-ink-300">Running...</p>
                ) : failed ? (
                  <p className="text-red-300">{failureMessage(output)}</p>
                ) : (
                  <ToolResultBody name={toolName} output={output} />
                )}
              </div>
            );
          }
          if (part.type === "reasoning") {
            return null;
          }
          return null;
        })}
      </div>
    </div>
  );
}

function ToolResultBody({ name, output }: { name: string; output: unknown }) {
  if (!output || typeof output !== "object") {
    return <p className="text-ink-300">done</p>;
  }
  const o = output as {
    imageId?: string;
    videoId?: string;
    storagePath?: string;
    motionPrompt?: string;
    cameraPrompt?: string;
    durationSeconds?: number;
  };

  if ((name === "generate_image" || name === "tweak_image") && o.storagePath) {
    return (
      <div className="space-y-1">
        <SignedImage
          bucket="campaign-outputs"
          path={o.storagePath}
          alt={o.imageId ?? "generated image"}
          className="mt-1 max-h-80 w-full rounded object-contain"
        />
        <p className="text-[10px] text-ink-300">
          image {o.imageId?.slice(0, 8) ?? "?"} — click to enlarge
        </p>
      </div>
    );
  }

  if ((name === "make_video" || name === "tweak_video") && o.storagePath) {
    return (
      <div className="space-y-1">
        <SignedVideo path={o.storagePath} className="mt-1 max-h-80 w-full rounded" />
        <p className="text-[10px] text-ink-300">video {o.videoId?.slice(0, 8) ?? "?"}</p>
      </div>
    );
  }

  if (name === "generate_image" || name === "tweak_image") {
    return <p className="text-ink-300">image {o.imageId?.slice(0, 8) ?? "?"} added</p>;
  }
  if (name === "make_video" || name === "tweak_video") {
    return <p className="text-ink-300">video {o.videoId?.slice(0, 8) ?? "?"} added</p>;
  }
  if (name === "lock_image") {
    return <p className="text-ink-300">locked</p>;
  }
  if (name === "propose_video_prompt") {
    return (
      <p className="whitespace-pre-wrap text-ink-300">
        Motion: {o.motionPrompt}
        {"\n"}Camera: {o.cameraPrompt}
        {"\n"}
        {o.durationSeconds}s
      </p>
    );
  }
  return <p className="text-ink-300">done</p>;
}

function isOutputError(output: unknown): boolean {
  if (!output || typeof output !== "object") return false;
  const o = output as { ok?: boolean };
  return o.ok === false;
}

function failureMessage(output: unknown): string {
  if (!output || typeof output !== "object") return "Tool failed.";
  const o = output as { error?: string };
  return o.error ? `failed: ${o.error}` : "Tool failed.";
}
