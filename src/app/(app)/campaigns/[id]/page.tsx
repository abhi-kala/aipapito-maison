import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";
import { loadChatHistory } from "@/actions/chat-history";

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("id, title, local_folder_slug, created_at, model_profile_id")
    .eq("id", id)
    .single();
  if (!campaign) notFound();

  // Fetch the primary model's offload status + name so the workspace can do
  // a pre-flight re-upload of the local cards before any generation.
  let primaryModel: {
    id: string;
    name: string;
    isOffloaded: boolean;
    hasBodyCard: boolean;
  } | null = null;
  if (campaign.model_profile_id) {
    const { data: pm } = await supabase
      .from("model_profiles")
      .select("id, name, metadata, body_reference_paths")
      .eq("id", campaign.model_profile_id)
      .single();
    if (pm) {
      primaryModel = {
        id: pm.id,
        name: pm.name,
        isOffloaded:
          ((pm.metadata as { cloud_offloaded?: boolean } | null) ?? {})
            .cloud_offloaded === true,
        hasBodyCard: ((pm.body_reference_paths as string[]) ?? []).length > 0,
      };
    }
  }

  const { data: imageRows } = await supabase
    .from("generated_images")
    .select(
      "id, generation_id, parent_image_id, storage_path, edit_instruction, is_locked, local_filename, created_at",
    )
    .eq("campaign_id", id)
    .order("created_at", { ascending: true });

  const { data: videoRows } = await supabase
    .from("generated_videos")
    .select(
      "id, source_image_id, parent_video_id, storage_path, motion_prompt, camera_prompt, duration_seconds, provider, edit_instruction, local_filename, created_at",
    )
    .eq("campaign_id", id)
    .order("created_at", { ascending: true });

  const { data: models } = await supabase
    .from("model_profiles")
    .select("id, name")
    .order("updated_at", { ascending: false });

  const images = imageRows ?? [];
  const videos = videoRows ?? [];
  const initialMessages = await loadChatHistory({ campaignId: id });

  return (
    <ChatWorkspace
      campaign={campaign}
      primaryModel={primaryModel}
      models={models ?? []}
      initialMessages={initialMessages}
      images={images.map((i) => ({
        id: i.id,
        storage_path: i.storage_path,
        is_locked: i.is_locked,
        edit_instruction: i.edit_instruction,
        local_filename: i.local_filename,
      }))}
      videos={videos.map((v) => ({
        id: v.id,
        storage_path: v.storage_path,
        motion_prompt: v.motion_prompt,
        camera_prompt: v.camera_prompt,
        duration_seconds: v.duration_seconds,
        provider: v.provider,
        local_filename: v.local_filename,
      }))}
      syncImages={images}
      syncVideos={videos}
    />
  );
}
