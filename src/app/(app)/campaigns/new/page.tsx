import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NewCampaignWizard, type ModelOption } from "@/components/campaign/NewCampaignWizard";

export default async function NewCampaignPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("model_profiles")
    .select("id, name, description, notes_luxury_style, face_reference_paths")
    .order("updated_at", { ascending: false });
  const models: ModelOption[] = (data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    description: m.description,
    notesLuxuryStyle: m.notes_luxury_style,
    facePaths: (m.face_reference_paths as string[]) ?? [],
  }));
  return <NewCampaignWizard models={models} />;
}
