// Builds a compact "what exists in this campaign right now" addendum that
// gets prepended to the chat system prompt on every request. Lets the
// director pick up where the member left off, even days later.

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function buildCampaignContextBlock(campaignId: string): Promise<string> {
  const supabase = await createSupabaseServerClient();

  const [{ data: campaign }, { data: models }, { data: images }, { data: videos }] =
    await Promise.all([
      supabase
        .from("campaigns")
        .select("title, created_at, model_profile_id")
        .eq("id", campaignId)
        .single(),
      supabase
        .from("model_profiles")
        .select("id, name, notes_luxury_style")
        .order("updated_at", { ascending: false })
        .limit(10),
      supabase
        .from("generated_images")
        .select("id, parent_image_id, is_locked, edit_instruction, local_filename, created_at")
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("generated_videos")
        .select(
          "id, source_image_id, parent_video_id, provider, motion_prompt, duration_seconds, created_at",
        )
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const lines: string[] = ["CURRENT CAMPAIGN STATE (always up to date):"];
  if (campaign) {
    lines.push(`- Title: "${campaign.title}". Created ${campaign.created_at}.`);
  }
  const primaryId = campaign?.model_profile_id as string | null | undefined;
  if (primaryId) {
    const primary = models?.find((m) => m.id === primaryId);
    if (primary) {
      const style = primary.notes_luxury_style ? ` — ${primary.notes_luxury_style}` : "";
      lines.push(`- PRIMARY MODEL for this campaign: ${primary.name} (id: ${primary.id})${style}`);
      lines.push(`    Default to this profile in generate_image unless the member explicitly switches.`);
    }
  }
  if (models && models.length > 0) {
    lines.push("- All available model profiles:");
    for (const m of models) {
      const style = m.notes_luxury_style ? ` — ${m.notes_luxury_style}` : "";
      const tag = m.id === primaryId ? " [primary]" : "";
      lines.push(`    • ${m.name} (id: ${m.id})${style}${tag}`);
    }
  } else {
    lines.push("- No model profiles saved yet. Member must add one in Models before generating.");
  }

  if (images && images.length > 0) {
    lines.push(`- Images (${images.length} most recent):`);
    for (const i of images) {
      const tags: string[] = [];
      if (i.is_locked) tags.push("LOCKED");
      if (i.parent_image_id) tags.push(`tweak of ${i.parent_image_id.slice(0, 6)}`);
      if (i.edit_instruction) tags.push(`"${i.edit_instruction}"`);
      const tagStr = tags.length ? ` [${tags.join(", ")}]` : "";
      lines.push(`    • ${i.local_filename ?? i.id.slice(0, 8)} (id: ${i.id})${tagStr}`);
    }
  } else {
    lines.push("- No images generated yet.");
  }

  if (videos && videos.length > 0) {
    lines.push(`- Videos (${videos.length} most recent):`);
    for (const v of videos) {
      const motion = v.motion_prompt ? ` motion: "${v.motion_prompt.slice(0, 80)}..."` : "";
      lines.push(
        `    • ${v.duration_seconds}s ${v.provider} from image ${v.source_image_id.slice(0, 6)} (id: ${v.id})${motion}`,
      );
    }
  }

  lines.push("");
  lines.push("When the member references 'the previous image', 'image 3', 'the one we liked' etc, look at this list and pick the matching id. Pass that id to tweak_image / lock_image / make_video.");

  return lines.join("\n");
}
