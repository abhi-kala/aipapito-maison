// Server-side Supabase client for Next.js App Router.
// Constructs per request from request cookies. Safe inside Server Components,
// Server Actions, route handlers, and middleware.

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

function readEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "tenant-sdk-next: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.",
    );
  }
  return { url, key };
}

// Use inside Server Components and Server Actions. Cookies are read-only in
// Server Components; the underlying ssr lib gracefully degrades there.
export async function createServerClientFromCookies(): Promise<SupabaseClient> {
  const { url, key } = readEnv();
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set({ name, value, ...options });
          }
        } catch {
          // setAll throws from Server Components; safe to ignore there.
        }
      },
    },
  });
}
