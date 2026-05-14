import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ModelLibrary, type ModelRow } from "@/components/models/ModelLibrary";

export default async function ModelsPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("model_profiles")
    .select(
      "id, name, description, notes_makeup, notes_skin_tone, notes_hair, notes_body_type, notes_luxury_style, face_reference_paths, body_reference_paths, metadata",
    )
    .order("updated_at", { ascending: false });
  return <ModelLibrary initial={(data ?? []) as ModelRow[]} />;
}
