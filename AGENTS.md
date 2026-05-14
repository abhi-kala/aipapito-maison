# luxury-campaign-studio — Agents

Mirrors CLAUDE.md so Codex sees the same rules. Read both before editing.

## Stack
Next.js 15 App Router, TypeScript strict, Tailwind, Supabase (auth/db/storage),
Vercel AI SDK, tenant-sdk-next for membership. Vercel deploy.

## Skills
- skills/aipapito-platform/SKILL_NEXT15_TENANT_SCAFFOLD.md
- skills/aipapito-platform/SKILL_HIDDEN_PROMPT_SERVER_ACTION.md
- skills/aipapito-platform/SKILL_LUXURY_IMAGE_PROMPTING.md
- skills/aipapito-platform/SKILL_VIDEO_PROVIDER_ROUTER.md
- skills/aipapito-platform/SKILL_SUPABASE_MEMBERS_PATTERN.md
- skills/aipapito-platform/SKILL_FILE_SYSTEM_ACCESS.md
- skills/shared/SKILL_IMAGE_PROMPT_ARCHITECT.md
- skills/shared/video/SKILL_SEEDANCE.md
- skills/shared/video/SKILL_IMAGE_GEN.md
- skills/shared/SKILL_REACT_BEST_PRACTICES.md
- skills/shared/SKILL_UI_UX_PRO_MAX.md
- skills/shared/SKILL_FRONTEND_DESIGN.md
- skills/shared/SKILL_RALPH_LOOP.md

## Rules
- Server Components default. Add "use client" only where state, effects, or DOM APIs are needed.
- Mutations only via Server Actions in src/actions/.
- Hidden prompts (src/lib/prompts/**) must NEVER be imported from src/app/** or src/components/**. `pnpm prompt-check` enforces this.
- Member API key lives in browser localStorage only. Server Actions receive it per request and must not log or persist it.
- Seedance 2 only. Never Seedance 1.
- No em dashes in UI copy.
- Tables snake_case plural, RLS enabled.
