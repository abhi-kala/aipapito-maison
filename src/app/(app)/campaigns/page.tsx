import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CampaignsList, type CampaignRow } from "@/components/campaign/CampaignsList";

export default async function CampaignsListPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("campaigns")
    .select("id, title, local_folder_slug, created_at, starred_at")
    .order("starred_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  return <CampaignsList initial={(data ?? []) as CampaignRow[]} />;
}
