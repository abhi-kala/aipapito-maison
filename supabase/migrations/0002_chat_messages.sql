-- 0002_chat_messages.sql
-- Persist the creative-director chat thread per campaign per member.
-- Lets a member close the tab and pick up exactly where they left off.

create table if not exists public.chat_messages (
  id text primary key,                    -- UIMessage id (client-generated)
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system','tool')),
  parts jsonb not null,                   -- UIMessage.parts array, verbatim
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_campaign_idx on public.chat_messages(campaign_id, created_at);
create index if not exists chat_messages_user_idx on public.chat_messages(user_id);

alter table public.chat_messages enable row level security;

drop policy if exists "chat_messages_select_own" on public.chat_messages;
create policy "chat_messages_select_own" on public.chat_messages
  for select using (auth.uid() = user_id);

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own" on public.chat_messages
  for insert with check (auth.uid() = user_id);

drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_delete_own" on public.chat_messages
  for delete using (auth.uid() = user_id);
