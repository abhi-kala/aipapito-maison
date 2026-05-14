-- 0007_evolink_video_provider.sql
-- Allow "seedance-2-evolink" as a video provider on generated_videos.
-- Routes through evolink.ai instead of Replicate. Async API (POST + poll).

alter table public.generated_videos
  drop constraint if exists generated_videos_provider_check;

alter table public.generated_videos
  add constraint generated_videos_provider_check
  check (provider in ('seedance-2', 'seedance-2-evolink', 'wan21-i2v', 'kling', 'hailuo'));
