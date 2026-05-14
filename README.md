# aipapito-maison

Maison — the editorial campaign studio for aipapito members.

Live: https://app.aipapito.com

## Stack

- Next.js 15 (App Router) + TypeScript strict
- Tailwind
- Supabase (auth, Postgres with RLS, Storage)
- Vercel AI SDK + per-provider clients (Replicate, OpenAI, Evolink)
- File System Access API for local-first member storage (Chrome/Edge/Brave)

## Local dev

```bash
pnpm install
cp .env.local.example .env.local   # fill in Supabase values
pnpm dev                            # http://localhost:3000
```

Member's image/video provider API keys (Replicate, OpenAI, Evolink) never live
in env or DB. They sit in browser localStorage and are passed to each Server
Action per request.

## Verify before commit

```bash
pnpm verify   # typecheck + lint + prompt-check
```

`prompt-check` is a static guard: no file under `src/app/**` or
`src/components/**` may import from `src/lib/prompts/**`. Build fails on a hit.

## Env vars (production)

Set in Vercel project settings:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `NEXT_PUBLIC_HUB_UPSELL_URL` (default `https://app.aipapito.com`)
- `NEXT_PUBLIC_TENANT_NAME` (legacy slug `luxury-campaign-studio`, used for `is-member` lookup)
- `NEXT_PUBLIC_TENANT_TITLE` (default `Maison`)

## Deploy

`main` auto-deploys to production on Vercel. Feature branches get preview URLs.
