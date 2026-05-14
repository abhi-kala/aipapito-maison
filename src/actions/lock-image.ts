"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";

const Input = z.object({
  imageId: z.string().uuid(),
  locked: z.boolean().default(true),
});

export async function lockImage(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase } = await ensureMemberAndClient();
  const { error } = await supabase
    .from("generated_images")
    .update({ is_locked: parsed.locked })
    .eq("id", parsed.imageId);
  if (error) throw error;
  return { ok: true };
}
