"use server";

// Shared helpers for Server Actions. Keep this file lean.

import { requireMemberServer } from "@/lib/tenant-sdk-next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function ensureMemberAndClient() {
  const member = await requireMemberServer({ onInactive: "throw", onSignedOut: "throw" });
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) throw new Error("auth: no user id");
  return { supabase, userId, email: member.email };
}
