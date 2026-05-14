-- Luxury Campaign Studio — initial schema.
-- Membership comes from aipapito-platform `members` table + `is-member` edge function.
-- No membership_status column anywhere here.

create extension if not exists "pgcrypto";

-- ---------------- model_profiles ----------------
create table if not exists public.model_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  notes_makeup text,
  notes_skin_tone text,
  notes_hair text,
  notes_body_type text,
  notes_luxury_style text,
  face_reference_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists model_profiles_user_idx on public.model_profiles(user_id);

-- ---------------- campaigns ----------------
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  local_folder_slug text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campaigns_user_idx on public.campaigns(user_id);

-- ---------------- generations ----------------
create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  model_profile_id uuid references public.model_profiles(id) on delete set null,
  scene_description text not null,
  product_reference_path text,
  scene_reference_path text,
  provider text not null,
  prompt_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists generations_campaign_idx on public.generations(campaign_id);

-- ---------------- generated_images ----------------
create table if not exists public.generated_images (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  parent_image_id uuid references public.generated_images(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  local_filename text,
  edit_instruction text,
  is_locked boolean not null default false,
  width int,
  height int,
  created_at timestamptz not null default now()
);
create index if not exists generated_images_campaign_idx on public.generated_images(campaign_id);
create index if not exists generated_images_parent_idx on public.generated_images(parent_image_id);

-- ---------------- generated_videos ----------------
create table if not exists public.generated_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  source_image_id uuid not null references public.generated_images(id) on delete cascade,
  parent_video_id uuid references public.generated_videos(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('seedance-2','wan21-i2v','kling','hailuo')),
  motion_prompt text not null,
  camera_prompt text not null,
  edit_instruction text,
  duration_seconds int not null,
  prompt_metadata jsonb not null default '{}'::jsonb,
  storage_path text not null,
  local_filename text,
  created_at timestamptz not null default now()
);
create index if not exists generated_videos_campaign_idx on public.generated_videos(campaign_id);
create index if not exists generated_videos_source_idx on public.generated_videos(source_image_id);
create index if not exists generated_videos_parent_idx on public.generated_videos(parent_video_id);

-- ---------------- RLS ----------------
alter table public.model_profiles    enable row level security;
alter table public.campaigns         enable row level security;
alter table public.generations       enable row level security;
alter table public.generated_images  enable row level security;
alter table public.generated_videos  enable row level security;

-- Owner-only policies. The user_id column is the source of truth.
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'model_profiles','campaigns','generations','generated_images','generated_videos'
  ])
  loop
    execute format(
      'drop policy if exists "%1$s_select_own" on public.%1$s; '
      'create policy "%1$s_select_own" on public.%1$s '
      '  for select using (auth.uid() = user_id);', t);
    execute format(
      'drop policy if exists "%1$s_insert_own" on public.%1$s; '
      'create policy "%1$s_insert_own" on public.%1$s '
      '  for insert with check (auth.uid() = user_id);', t);
    execute format(
      'drop policy if exists "%1$s_update_own" on public.%1$s; '
      'create policy "%1$s_update_own" on public.%1$s '
      '  for update using (auth.uid() = user_id);', t);
    execute format(
      'drop policy if exists "%1$s_delete_own" on public.%1$s; '
      'create policy "%1$s_delete_own" on public.%1$s '
      '  for delete using (auth.uid() = user_id);', t);
  end loop;
end $$;

-- ---------------- Storage buckets ----------------
-- Both buckets private. Reads via signed URLs only.
insert into storage.buckets (id, name, public)
  values ('campaign-references', 'campaign-references', false)
  on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
  values ('campaign-outputs', 'campaign-outputs', false)
  on conflict (id) do nothing;

-- Storage policies: user can read/write only under their own user-id prefix.
do $$
declare b text;
begin
  for b in select unnest(array['campaign-references','campaign-outputs'])
  loop
    execute format(
      'drop policy if exists "%1$s_owner_select" on storage.objects; '
      'create policy "%1$s_owner_select" on storage.objects '
      '  for select using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
    execute format(
      'drop policy if exists "%1$s_owner_insert" on storage.objects; '
      'create policy "%1$s_owner_insert" on storage.objects '
      '  for insert with check (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
    execute format(
      'drop policy if exists "%1$s_owner_update" on storage.objects; '
      'create policy "%1$s_owner_update" on storage.objects '
      '  for update using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
    execute format(
      'drop policy if exists "%1$s_owner_delete" on storage.objects; '
      'create policy "%1$s_owner_delete" on storage.objects '
      '  for delete using (bucket_id = %1$L and (storage.foldername(name))[1] = auth.uid()::text);', b);
  end loop;
end $$;
