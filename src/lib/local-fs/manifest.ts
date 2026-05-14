// Manifest shape that mirrors the DB rows into the local campaign.json.
// Rebuildable from Supabase any time the member wants to re-sync.

export interface ManifestImage {
  id: string;
  generation_id: string | null;
  parent_image_id: string | null;
  filename: string;
  edit_instruction: string | null;
  is_locked: boolean;
  created_at: string;
}

export interface ManifestVideo {
  id: string;
  source_image_id: string;
  parent_video_id: string | null;
  provider: string;
  motion_prompt: string;
  camera_prompt: string;
  edit_instruction: string | null;
  duration_seconds: number;
  filename: string;
  created_at: string;
}

export interface CampaignManifest {
  id: string;
  title: string;
  slug: string;
  created_at: string;
  images: ManifestImage[];
  videos: ManifestVideo[];
}
