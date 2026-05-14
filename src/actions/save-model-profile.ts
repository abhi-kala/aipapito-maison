"use server";

import { z } from "zod";
import { ensureMemberAndClient } from "./_helpers";

const Input = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional(),
  notesMakeup: z.string().max(500).optional(),
  notesSkinTone: z.string().max(200).optional(),
  notesHair: z.string().max(200).optional(),
  notesBodyType: z.string().max(200).optional(),
  notesLuxuryStyle: z.string().max(400).optional(),
  faceReferencePaths: z.array(z.string()).max(8).default([]),
  bodyReferencePaths: z.array(z.string()).max(4).default([]),
});

export async function saveModelProfile(input: z.input<typeof Input>) {
  const parsed = Input.parse(input);
  const { supabase, userId } = await ensureMemberAndClient();

  const row = {
    user_id: userId,
    name: parsed.name,
    description: parsed.description ?? null,
    notes_makeup: parsed.notesMakeup ?? null,
    notes_skin_tone: parsed.notesSkinTone ?? null,
    notes_hair: parsed.notesHair ?? null,
    notes_body_type: parsed.notesBodyType ?? null,
    notes_luxury_style: parsed.notesLuxuryStyle ?? null,
    face_reference_paths: parsed.faceReferencePaths,
    body_reference_paths: parsed.bodyReferencePaths,
    updated_at: new Date().toISOString(),
  };

  if (parsed.id) {
    const { data, error } = await supabase
      .from("model_profiles")
      .update(row)
      .eq("id", parsed.id)
      .select("*")
      .single();
    if (error) throw error;
    return { profile: data };
  }
  const { data, error } = await supabase
    .from("model_profiles")
    .insert(row)
    .select("*")
    .single();
  if (error) throw error;
  return { profile: data };
}
