"use client";

import { getBrowserClient } from "./client";

export interface SignInOptions {
  // Where to send the user back after Google completes OAuth.
  // Defaults to the current window location.
  redirectTo?: string;
}

export async function signIn(options: SignInOptions = {}): Promise<void> {
  const supabase = getBrowserClient();
  const redirectTo =
    options.redirectTo ??
    (typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined);
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: redirectTo ? { redirectTo } : undefined,
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const supabase = getBrowserClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export interface RawSession {
  email: string | null;
  accessToken: string | null;
}

export async function getRawSession(): Promise<RawSession> {
  const supabase = getBrowserClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const session = data.session;
  return {
    email: session?.user?.email?.toLowerCase() ?? null,
    accessToken: session?.access_token ?? null,
  };
}

export function onAuthChange(handler: (session: RawSession) => void): () => void {
  const supabase = getBrowserClient();
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    handler({
      email: session?.user?.email?.toLowerCase() ?? null,
      accessToken: session?.access_token ?? null,
    });
  });
  return () => data.subscription.unsubscribe();
}
