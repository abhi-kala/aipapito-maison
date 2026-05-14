-- 0008_kling_v3_evolink.sql
-- Allow "kling-v3-evolink" as a video provider on generated_videos.
-- Routes through evolink.ai's kling-v3-image-to-video endpoint
-- (same key as seedance-2-evolink, different model param + multi-shot payload).

alter table public.generated_videos
  drop constraint if exists generated_videos_provider_check;

alter table public.generated_videos
  add constraint generated_videos_provider_check
  check (provider in (
    'seedance-2',
    'seedance-2-evolink',
    'kling-v3-evolink',
    'wan21-i2v',
    'kling',
    'hailuo'
  ));
