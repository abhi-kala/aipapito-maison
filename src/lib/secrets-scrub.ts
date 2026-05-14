// Redact API keys and JWTs from any error before it crosses the server/client
// boundary. See skills/aipapito-platform/SKILL_HIDDEN_PROMPT_SERVER_ACTION.md.

const PATTERNS: Array<RegExp> = [
  /sk-[a-zA-Z0-9_\-]{20,}/g, // OpenAI / generic
  /r8_[a-zA-Z0-9]{20,}/g, // Replicate
  /Bearer\s+[a-zA-Z0-9_\-.]{20,}/gi,
  /eyJ[a-zA-Z0-9_\-]+\.eyJ[a-zA-Z0-9_\-]+\.[a-zA-Z0-9_\-]+/g, // JWT
  /[a-zA-Z0-9_\-]{32,}/g, // any long token (last-resort)
];

export function scrubSecretsString(input: string, extra?: string): string {
  let out = input;
  if (extra && extra.length >= 8) {
    out = out.split(extra).join("[REDACTED]");
  }
  for (const re of PATTERNS) out = out.replace(re, "[REDACTED]");
  return out;
}

export function scrubSecrets(err: unknown, extra?: string): { message: string } {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
  return { message: scrubSecretsString(raw, extra) };
}
