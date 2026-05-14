"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";

const Input = z.object({
  campaignId: z.string().uuid(),
  starred: z.boolean(),
});

export async function starCampaign(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();
  const { error } = await supabase
    .from("campaigns")
    .update({
      starred_at: parsed.starred ? new Date().toISOString() : null,
    })
    .eq("id", parsed.campaignId)
    .eq("user_id", userId);
  if (error) throw error;
  return { ok: true };
}
