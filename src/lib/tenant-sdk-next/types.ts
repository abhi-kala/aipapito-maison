// Public types for @aipapito/tenant-sdk-next.
// Identical to the Vite SDK so future code can share types when we promote.

export type MemberStatus = "active" | "cancelled" | "past_due" | "unknown";
export type MemberTier = "starter" | "pro" | "enterprise";

export interface MemberInfo {
  email: string;
  status: MemberStatus;
  tier: MemberTier | null;
  active: boolean;
}

export interface SignedOutSession {
  state: "signed-out";
}

export interface SignedInButNotMemberSession {
  state: "signed-in-not-member";
  email: string;
  reason: "no-row" | "cancelled" | "past_due";
}

export interface ActiveMemberSession {
  state: "active";
  email: string;
  tier: MemberTier | null;
  accessToken: string;
}

export type TenantSession =
  | SignedOutSession
  | SignedInButNotMemberSession
  | ActiveMemberSession;

export interface SdkBrowserConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
  isMemberFunctionName?: string;
  membershipCacheMs?: number;
}

export type WorkspaceStatus =
  | "unsupported-browser"
  | "no-folder"
  | "permission-denied"
  | "ready";

export interface WorkspaceState {
  status: WorkspaceStatus;
  rootHandle: FileSystemDirectoryHandle | null;
}
