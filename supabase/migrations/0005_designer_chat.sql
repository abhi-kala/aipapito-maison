-- 0005_designer_chat.sql
-- Persist the casting director chat thread for the model designer flow.
-- Distinct from chat_messages (which is per-campaign) because model design
-- sessions are per-user and may target a profile or be a "new" draft.
--
-- session_key conventions:
--   "new"               — a fresh model being designed
--   "edit:<profile_id>" — editing an existing model_profile

create table if not exists public.designer_chat_messages (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_key text not null,
  role text not null check (role in ('user','assistant','system','tool')),
  parts jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists designer_chat_session_idx
  on public.designer_chat_messages(user_id, session_key, created_at);

alter table public.designer_chat_messages enable row level security;

drop policy if exists "designer_chat_select_own" on public.designer_chat_messages;
create policy "designer_chat_select_own" on public.designer_chat_messages
  for select using (auth.uid() = user_id);

drop policy if exists "designer_chat_insert_own" on public.designer_chat_messages;
create policy "designer_chat_insert_own" on public.designer_chat_messages
  for insert with check (auth.uid() = user_id);

drop policy if exists "designer_chat_delete_own" on public.designer_chat_messages;
create policy "designer_chat_delete_own" on public.designer_chat_messages
  for delete using (auth.uid() = user_id);
