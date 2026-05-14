#!/usr/bin/env bash
# Static guard: hidden prompts must never be imported from client paths.
# See skills/aipapito-platform/SKILL_HIDDEN_PROMPT_SERVER_ACTION.md.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HITS="$(grep -RInE "from ['\"]@/lib/prompts" "$ROOT/src/app" "$ROOT/src/components" 2>/dev/null || true)"

if [ -n "$HITS" ]; then
  echo "Hidden prompts must not be imported from src/app/** or src/components/**:"
  echo "$HITS"
  exit 1
fi

echo "prompt-check: ok"
