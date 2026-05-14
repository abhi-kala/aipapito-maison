"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import type { UIMessage } from "ai";

const LoadInput = z.object({ campaignId: z.string().uuid() });

export async function loadChatHistory(input: z.input<typeof LoadInput>): Promise<UIMessage[]> {
  const parsed = LoadInput.parse(input);
  const { supabase } = await ensureMemberAndClient();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, role, parts")
    .eq("campaign_id", parsed.campaignId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id as string,
    role: r.role as UIMessage["role"],
    parts: r.parts as UIMessage["parts"],
  }));
}

const SaveInput = z.object({
  campaignId: z.string().uuid(),
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system", "tool"]),
      parts: z.unknown(),
    }),
  ),
});

export async function saveChatMessages(input: z.input<typeof SaveInput>) {
  const parsed = SaveInput.parse(input);
  if (parsed.messages.length === 0) return { ok: true };
  const { supabase, userId } = await ensureMemberAndClient();
  const rows = parsed.messages.map((m) => ({
    id: m.id,
    campaign_id: parsed.campaignId,
    user_id: userId,
    role: m.role,
    parts: m.parts,
  }));
  const { error } = await supabase.from("chat_messages").upsert(rows, { onConflict: "id" });
  if (error) throw error;
  return { ok: true };
}

// Service-role variant. Same purpose as saveDesignerMessagesAsService: used
// from AI SDK onFinish callbacks where Next.js cookies() context is gone
// and RLS would otherwise reject the insert.
const SaveAsServiceInput = z.object({
  userId: z.string().uuid(),
  campaignId: z.string().uuid(),
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["user", "assistant", "system", "tool"]),
      parts: z.unknown(),
    }),
  ),
});

export async function saveChatMessagesAsService(
  input: z.input<typeof SaveAsServiceInput>,
) {
  const parsed = SaveAsServiceInput.parse(input);
  if (parsed.messages.length === 0) return { ok: true };
  const supabase = createSupabaseServiceClient();
  const rows = parsed.messages.map((m) => ({
    id: m.id,
    campaign_id: parsed.campaignId,
    user_id: parsed.userId,
    role: m.role,
    parts: m.parts,
  }));
  const { error } = await supabase.from("chat_messages").upsert(rows, { onConflict: "id" });
  if (error) throw error;
  return { ok: true };
}
