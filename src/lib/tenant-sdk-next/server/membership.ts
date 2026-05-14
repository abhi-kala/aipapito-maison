// Server-side membership checks. Used from Server Components, Server Actions,
// and middleware to gate routes.

import { redirect } from "next/navigation";
import { createServerClientFromCookies } from "./client";
import type {
  MemberInfo,
  TenantSession,
  MemberStatus,
  MemberTier,
} from "../types";

interface CacheEntry {
  email: string;
  info: MemberInfo;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const DEFAULT_CACHE_MS = 5 * 60 * 1000;
const HUB_UPSELL_URL = process.env.NEXT_PUBLIC_HUB_UPSELL_URL ?? "https://app.aipapito.com";

function isValidStatus(s: unknown): s is MemberStatus {
  return s === "active" || s === "cancelled" || s === "past_due" || s === "unknown";
}
function isValidTier(t: unknown): t is MemberTier {
  return t === "starter" || t === "pro" || t === "enterprise";
}

export async function fetchMemberInfoServer(): Promise<MemberInfo | null> {
  const supabase = await createServerClientFromCookies();
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.email || !session.access_token) return null;

  const email = session.user.email.toLowerCase();
  const now = Date.now();
  const cached = cache.get(email);
  if (cached && cached.expiresAt > now) return cached.info;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const fnName = process.env.NEXT_PUBLIC_IS_MEMBER_FN ?? "is-member";
  const ttl = Number(process.env.NEXT_PUBLIC_MEMBERSHIP_CACHE_MS ?? DEFAULT_CACHE_MS);

  const res = await fetch(`${url}/functions/v1/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return { email, status: "unknown", tier: null, active: false };
  }

  const body = (await res.json()) as {
    active?: boolean;
    status?: string | null;
    tier?: string | null;
    email?: string;
  };

  const info: MemberInfo = {
    email: (body.email ?? email).toLowerCase(),
    status: isValidStatus(body.status) ? body.status : "unknown",
    tier: isValidTier(body.tier) ? body.tier : null,
    active: body.active === true,
  };

  cache.set(info.email, { email: info.email, info, expiresAt: now + ttl });
  return info;
}

export async function getMemberSessionServer(): Promise<TenantSession> {
  const supabase = await createServerClientFromCookies();
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.email || !session.access_token) return { state: "signed-out" };

  const info = await fetchMemberInfoServer();
  if (!info) return { state: "signed-out" };

  if (info.active) {
    return {
      state: "active",
      email: info.email,
      tier: info.tier,
      accessToken: session.access_token,
    };
  }
  const reason: "no-row" | "cancelled" | "past_due" =
    info.status === "cancelled" ? "cancelled" : info.status === "past_due" ? "past_due" : "no-row";
  return { state: "signed-in-not-member", email: info.email, reason };
}

// Server Component / Server Action guard. Redirects on failure unless `mode`
// asks for a thrown error (useful inside Server Actions where we want to
// return structured failure to the client).
export interface RequireMemberOptions {
  // What to do if not signed in. Default: redirect to hub upsell.
  onSignedOut?: "redirect" | "throw";
  // What to do if signed in but not active. Default: redirect to hub upsell.
  onInactive?: "redirect" | "throw";
}

export async function requireMemberServer(
  options: RequireMemberOptions = {},
): Promise<{ email: string; tier: MemberTier | null; accessToken: string }> {
  const session = await getMemberSessionServer();
  if (session.state === "signed-out") {
    if (options.onSignedOut === "throw") {
      throw new Error("requireMemberServer: signed-out");
    }
    redirect(HUB_UPSELL_URL);
  }
  if (session.state === "signed-in-not-member") {
    if (options.onInactive === "throw") {
      throw new Error(`requireMemberServer: inactive (${session.reason})`);
    }
    redirect(`${HUB_UPSELL_URL}/upsell?reason=${session.reason}`);
  }
  return {
    email: session.email,
    tier: session.tier,
    accessToken: session.accessToken,
  };
}

// Looser guard: any signed-in user, member or not. Read-only routes that
// should survive a lapse use this.
export async function requireSignedInServer(): Promise<{ email: string }> {
  const supabase = await createServerClientFromCookies();
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.email) {
    redirect(HUB_UPSELL_URL);
  }
  return { email: session!.user!.email!.toLowerCase() };
}

export function clearMembershipCacheServer(email?: string): void {
  if (email) cache.delete(email.toLowerCase());
  else cache.clear();
}
