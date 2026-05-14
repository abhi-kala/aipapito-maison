"use client";

// Browser-side membership lookup. Calls the is-member edge function with the
// user's JWT and caches the result for a short window so we don't hit the
// function on every render.

import { getBrowserClient, getBrowserConfig } from "./client";
import { getRawSession } from "./auth";
import type {
  MemberInfo,
  TenantSession,
  MemberTier,
  MemberStatus,
} from "../types";

interface CacheEntry {
  email: string;
  info: MemberInfo;
  expiresAt: number;
}

let cache: CacheEntry | null = null;
const DEFAULT_CACHE_MS = 5 * 60 * 1000;

function isValidStatus(s: unknown): s is MemberStatus {
  return s === "active" || s === "cancelled" || s === "past_due" || s === "unknown";
}
function isValidTier(t: unknown): t is MemberTier {
  return t === "starter" || t === "pro" || t === "enterprise";
}

export async function fetchMemberInfoBrowser(): Promise<MemberInfo | null> {
  const session = await getRawSession();
  if (!session.email || !session.accessToken) return null;

  const now = Date.now();
  if (cache && cache.email === session.email && cache.expiresAt > now) {
    return cache.info;
  }

  const config = getBrowserConfig();
  const fnName = config.isMemberFunctionName ?? "is-member";
  const ttl = config.membershipCacheMs ?? DEFAULT_CACHE_MS;
  const url = `${config.supabaseUrl}/functions/v1/${fnName}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.accessToken}`,
    },
  });

  if (!res.ok) {
    return { email: session.email, status: "unknown", tier: null, active: false };
  }

  const body = (await res.json()) as {
    active?: boolean;
    status?: string | null;
    tier?: string | null;
    email?: string;
  };

  const info: MemberInfo = {
    email: (body.email ?? session.email).toLowerCase(),
    status: isValidStatus(body.status) ? body.status : "unknown",
    tier: isValidTier(body.tier) ? body.tier : null,
    active: body.active === true,
  };

  cache = { email: info.email, info, expiresAt: now + ttl };
  return info;
}

export async function getMemberSessionBrowser(): Promise<TenantSession> {
  const supabase = getBrowserClient();
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.email || !session.access_token) {
    return { state: "signed-out" };
  }

  const info = await fetchMemberInfoBrowser();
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

export function clearMembershipCacheBrowser(): void {
  cache = null;
}
