// Server-side text sanitizer. Strips words that trigger image-provider
// sensitivity filters (E005 etc) even in clearly benign contexts.
// Applied to scene descriptions, face/body card variables, edit instructions,
// and motion/camera prompts before they reach the provider.

const REPLACEMENTS: Array<[RegExp, string]> = [
  // Specific phrases first (longest match wins)
  [/\brose[\s-]+nude\b/gi, "soft rose"],
  [/\bglossy[\s-]+nude\b/gi, "soft pink gloss"],
  [/\bplum[\s-]+nude\b/gi, "muted plum"],
  [/\bpink[\s-]+nude\b/gi, "soft pink"],
  [/\bbeige[\s-]+nude\b/gi, "warm beige"],
  [/\bnude[\s-]+pink\b/gi, "soft pink"],
  [/\bnude[\s-]+rose\b/gi, "soft rose"],
  [/\bnude[\s-]+lip\b/gi, "neutral lip"],
  [/\bnude[\s-]+lips\b/gi, "neutral lips"],
  // Bare token last
  [/\bnude\b/gi, "neutral"],
];

export function sanitizePromptText(input: string): string {
  let out = input;
  for (const [re, repl] of REPLACEMENTS) out = out.replace(re, repl);
  return out;
}

// Apply to every string-valued field of an object. Returns a new object.
export function sanitizeStringFields<T extends object>(input: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    out[k] = typeof v === "string" ? sanitizePromptText(v) : v;
  }
  return out as T;
}
