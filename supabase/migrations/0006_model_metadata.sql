-- 0006_model_metadata.sql
-- Track model-level metadata (cloud offload status, local filenames, etc).

alter table public.model_profiles
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists model_profiles_offloaded_idx
  on public.model_profiles((metadata->>'cloud_offloaded'));
