-- 0009_campaign_starred.sql
-- Pin campaigns to the top of the list. Nullable timestamp so we can sort
-- starred-by-most-recently-starred without losing chronology among unstarred.

alter table public.campaigns
  add column if not exists starred_at timestamptz;

create index if not exists campaigns_starred_idx
  on public.campaigns (starred_at desc nulls last, created_at desc);
