"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { UIMessage } from "ai";

const LoadInput = z.object({ sessionKey: z.string().min(1).max(120) });

export async function loadDesignerHistory(
  input: z.input<typeof LoadInput>,
): Promise<UIMessage[]> {
  const parsed = LoadInput.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();
  const { data, error } = await supabase
    .from("designer_chat_messages")
    .select("id, role, parts")
    .eq("user_id", userId)
    .eq("session_key", parsed.sessionKey)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    role: r.role as UIMessage["role"],
    parts: r.parts as UIMessage["parts"],
  }));
}

const SaveInput = z.object({
  sessionKey: z.string().min(1).max(120),
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system", "tool"]),
      parts: z.unknown(),
    }),
  ),
});

export async function saveDesignerMessages(input: z.input<typeof SaveInput>) {
  const parsed = SaveInput.parse(input);
  if (parsed.messages.length === 0) return { ok: true };
  const { supabase, userId } = await ensureMemberAndClient();
  const rows = parsed.messages.map((m) => ({
    id: m.id,
    user_id: userId,
    session_key: parsed.sessionKey,
    role: m.role,
    parts: m.parts,
  }));
  const { error } = await supabase
    .from("designer_chat_messages")
    .upsert(rows, { onConflict: "id" });
  if (error) throw error;
  return { ok: true };
}

const ClearInput = z.object({ sessionKey: z.string().min(1).max(120) });

export async function clearDesignerHistory(input: z.input<typeof ClearInput>) {
  const parsed = ClearInput.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();
  const { error } = await supabase
    .from("designer_chat_messages")
    .delete()
    .eq("user_id", userId)
    .eq("session_key", parsed.sessionKey);
  if (error) throw error;
  return { ok: true };
}

// Service-role variant for deferred writes (e.g. AI SDK's onFinish callback
// which runs after the response is streamed out, by which point Next.js
// cookies() has been released and RLS would reject the insert). Caller MUST
// pass the user_id captured earlier in the request.
const SaveAsServiceInput = z.object({
  userId: z.string().uuid(),
  sessionKey: z.string().min(1).max(120),
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system", "tool"]),
      parts: z.unknown(),
    }),
  ),
});

export async function saveDesignerMessagesAsService(
  input: z.input<typeof SaveAsServiceInput>,
) {
  const parsed = SaveAsServiceInput.parse(input);
  if (parsed.messages.length === 0) return { ok: true };
  const supabase = createSupabaseServiceClient();
  const rows = parsed.messages.map((m) => ({
    id: m.id,
    user_id: parsed.userId,
    session_key: parsed.sessionKey,
    role: m.role,
    parts: m.parts,
  }));
  const { error } = await supabase
    .from("designer_chat_messages")
    .upsert(rows, { onConflict: "id" });
  if (error) throw error;
  return { ok: true };
}
