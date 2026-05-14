"use client";

import {
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { onAuthChange, signIn, signOut } from "./auth";
import { getMemberSessionBrowser, clearMembershipCacheBrowser } from "./membership";
import {
  getWorkspaceState,
  pickWorkspaceFolder,
  requestHandlePermission,
  clearStoredHandle,
} from "./workspace";
import type { TenantSession, WorkspaceState } from "../types";

export interface UseMemberResult {
  status: "loading" | "ready" | "error";
  session: TenantSession | null;
  error: Error | null;
  refresh: () => Promise<void>;
  signIn: (redirectTo?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export function useMember(): UseMemberResult {
  const [session, setSession] = useState<TenantSession | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await getMemberSessionBrowser();
      setSession(next);
      setStatus("ready");
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const unsub = onAuthChange(() => {
      clearMembershipCacheBrowser();
      void refresh();
    });
    return unsub;
  }, [refresh]);

  const handleSignIn = useCallback(async (redirectTo?: string) => {
    await signIn(redirectTo ? { redirectTo } : {});
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut();
    clearMembershipCacheBrowser();
    setSession({ state: "signed-out" });
  }, []);

  return {
    status,
    session,
    error,
    refresh,
    signIn: handleSignIn,
    signOut: handleSignOut,
  };
}

export interface RequireMemberProps {
  loading?: ReactNode;
  signedOut: ReactNode;
  notMember: (props: {
    email: string;
    reason: "no-row" | "cancelled" | "past_due";
  }) => ReactNode;
  active: (props: { email: string; tier: string | null }) => ReactNode;
}

export function RequireMember(props: RequireMemberProps): ReactNode {
  const { status, session } = useMember();

  if (status === "loading") return props.loading ?? null;
  if (!session || session.state === "signed-out") return props.signedOut;
  if (session.state === "signed-in-not-member") {
    return props.notMember({ email: session.email, reason: session.reason });
  }
  return props.active({ email: session.email, tier: session.tier });
}

export interface UseLocalWorkspaceResult {
  state: WorkspaceState;
  refresh: () => Promise<void>;
  pickFolder: () => Promise<void>;
  regrantPermission: () => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

export function useLocalWorkspace(): UseLocalWorkspaceResult {
  const [state, setState] = useState<WorkspaceState>({
    status: "no-folder",
    rootHandle: null,
  });

  const refresh = useCallback(async () => {
    setState(await getWorkspaceState());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const pickFolder = useCallback(async () => {
    await pickWorkspaceFolder();
    await refresh();
  }, [refresh]);

  const regrantPermission = useCallback(async () => {
    if (!state.rootHandle) return;
    await requestHandlePermission(state.rootHandle);
    await refresh();
  }, [state.rootHandle, refresh]);

  const resetWorkspace = useCallback(async () => {
    await clearStoredHandle();
    await refresh();
  }, [refresh]);

  return { state, refresh, pickFolder, regrantPermission, resetWorkspace };
}
