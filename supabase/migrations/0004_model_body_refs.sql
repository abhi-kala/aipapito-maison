-- 0004_model_body_refs.sql
-- Each model profile now has TWO reference sets:
--   face_reference_paths  — the canonical face card(s). Already exists.
--   body_reference_paths  — the canonical body card(s). New.
-- During generation we pass face refs first, then body refs, to the provider's
-- image_input array. gpt-image-2 treats image[0] as the primary identity ref
-- and the rest as supporting refs.

alter table public.model_profiles
  add column if not exists body_reference_paths text[] not null default '{}';
