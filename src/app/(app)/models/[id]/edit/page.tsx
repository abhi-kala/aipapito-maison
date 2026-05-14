import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ModelDesignerWorkspace } from "@/components/models/ModelDesignerWorkspace";
import { loadDesignerHistory } from "@/actions/designer-chat-history";

export default async function ModelEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("model_profiles")
    .select("id, name, face_reference_paths, body_reference_paths")
    .eq("id", id)
    .single();
  if (!data) notFound();

  const sessionKey = `edit:${id}`;
  const initialMessages = await loadDesignerHistory({ sessionKey });

  return (
    <ModelDesignerWorkspace
      sessionKey={sessionKey}
      initialMessages={initialMessages}
      existingProfile={{
        id: data.id,
        name: data.name,
        facePaths: (data.face_reference_paths as string[]) ?? [],
        bodyPaths: (data.body_reference_paths as string[]) ?? [],
      }}
    />
  );
}
