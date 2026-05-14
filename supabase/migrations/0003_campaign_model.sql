-- 0003_campaign_model.sql
-- Bind a primary model profile to each campaign. Lets the new campaign wizard
-- ask the member which model to shoot with up front. The director still picks
-- model per shot in chat, but this column is the default + the "first hint"
-- in the campaign context block.

alter table public.campaigns
  add column if not exists model_profile_id uuid references public.model_profiles(id) on delete set null;

create index if not exists campaigns_model_idx on public.campaigns(model_profile_id);
