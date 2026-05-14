# luxury-campaign-studio
Part of the Papito workspace and the first Next.js tenant of aipapito-platform.
See `projects/aipapito-platform/CLAUDE.md` and root `CLAUDE.md` for global context.

## Purpose
Members generate ultra-luxury campaign stills (3 per request), chat-edit them
into branched variants, lock an image, then send it to a video model
(Seedance 2 default) with an inspectable and editable motion prompt. Iteration
on videos works the same way as on images. Every artifact is mirrored from
Supabase to a local folder on the member's machine via the File System Access
API. Multi-scene narrative work is intentionally out of scope (lives in a
future Luxury Film Studio tenant).

## Market
Worldwide, US first. Audience = active aipapito-platform members.

## Stack
- Next.js 15 App Router + TypeScript (strict + noUncheckedIndexedAccess)
- Tailwind + minimal in-repo UI primitives (shadcn install deferred to v1.1)
- Supabase (auth via tenant-sdk-next, Postgres with RLS, Storage)
- Vercel AI SDK approach via per-provider clients
  - Images: `google/nano-banana-pro` (default), `gpt-image-1` (option)
  - Videos: Seedance 2 (default), Wan2.1 I2V, Kling, Hailuo
- tenant-sdk-next for membership gate, auth, local workspace
- Vercel deploy at `luxury-campaign.aipapito.com`

## Skills used
- `skills/aipapito-platform/SKILL_NEXT15_TENANT_SCAFFOLD.md`
- `skills/aipapito-platform/SKILL_HIDDEN_PROMPT_SERVER_ACTION.md`
- `skills/aipapito-platform/SKILL_LUXURY_IMAGE_PROMPTING.md`
- `skills/aipapito-platform/SKILL_VIDEO_PROVIDER_ROUTER.md`
- `skills/aipapito-platform/SKILL_GPT_IMAGE_2_PROMPTING.md`
- `skills/aipapito-platform/SKILL_SEEDANCE_2_MULTI_SHOT.md`
- `skills/aipapito-platform/SKILL_SUPABASE_MEMBERS_PATTERN.md`
- `skills/aipapito-platform/SKILL_FILE_SYSTEM_ACCESS.md`
- `skills/shared/SKILL_IMAGE_PROMPT_ARCHITECT.md`
- `skills/shared/video/SKILL_IMAGE_GEN.md`
- `skills/shared/video/SKILL_SEEDANCE.md`
- `skills/shared/SKILL_REACT_BEST_PRACTICES.md`
- `skills/shared/SKILL_UI_UX_PRO_MAX.md`
- `skills/shared/SKILL_FRONTEND_DESIGN.md`
- `skills/shared/SKILL_RALPH_LOOP.md`

## Key files
- `src/app/(app)/` — authed routes (Dashboard, Generate, Campaigns, Models, Gallery, Settings)
- `src/app/auth/callback/route.ts` — Supabase OAuth code exchange
- `src/lib/tenant-sdk-next/` — local copy of `packages/tenant-sdk-next/` (Phase 0)
- `src/lib/prompts/**` — HIDDEN. Image + image-edit + video envelopes and composers. Server-only.
- `src/lib/ai.ts` — provider router (data-driven)
- `src/lib/providers.ts` — per-request Replicate / OpenAI client construction
- `src/lib/storage.ts` — Supabase storage uploads + signed URLs
- `src/lib/local-fs/` — File System Access wrappers for the campaign workspace folder
- `src/actions/` — Server Actions: createCampaign, generateStills, tweakImage, lockImage, composeVideoPrompt, generateVideo, tweakVideo, saveModelProfile, uploadReference, getSignedUrls
- `supabase/migrations/0001_initial.sql` — schema + RLS + storage buckets
- `scripts/prompt-check.sh` — CI guard that fails the build if a prompt file is imported from a client path
- `middleware.ts` — Supabase session cookie refresh

## Env vars
See `.env.local.example`. Required at minimum:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only, migrations)
- `NEXT_PUBLIC_HUB_UPSELL_URL` (default: https://app.aipapito.com)
- `NEXT_PUBLIC_TENANT_NAME=luxury-campaign-studio`
- `NEXT_PUBLIC_TENANT_TITLE=Luxury Campaign Studio`

The member's image/video provider API key never lives in env or DB. It sits in
`localStorage` and is passed to each Server Action invocation. See
`skills/aipapito-platform/SKILL_HIDDEN_PROMPT_SERVER_ACTION.md`.

## Run (local dev)
```
cp .env.local.example .env.local      # fill in Supabase values
pnpm install
pnpm dev                              # http://localhost:3000
```
Supabase migration:
```
pnpm dlx supabase db push             # against the platform's Supabase project
```

## Shared agent context
```
Project:        Luxury Campaign Studio
Client:         aipapito-platform members
Brand voice:    Luxury fashion editorial — minimal, confident, no fluff
Output targets: https://luxury-campaign.aipapito.com + member local folder
Do NOT:
  - Add a per-app membership_status field. RequireMember + is-member is the source.
  - Persist the member API key anywhere on the server.
  - Import any file under src/lib/prompts/** from a Client Component.
  - Use Seedance 1. Seedance 2 only.
  - Use em dashes in UI copy.
  - Build a timeline editor / audio / transitions. That's Luxury Film Studio's job.
Conventions:
  - Server Components by default; "use client" only when needed
  - Mutations only via Server Actions in src/actions/
  - Forms: react-hook-form + zod schemas co-located with the action
  - Tables: snake_case plural. RLS on every table.
  - Local filenames deterministic and human-readable
```

## Ralph loop
If `prd.json` exists with tasks where `passes: false`:
read `skills/shared/SKILL_RALPH_LOOP.md` and continue the next incomplete task.

## Architecture spec
`/Users/abhikala/.claude/plans/cached-percolating-anchor.md` (architect spec
that produced this tenant). Move to `spec/architect-2026-05-12.md` if/when
spec/ is wired into Ralph for this tenant.
