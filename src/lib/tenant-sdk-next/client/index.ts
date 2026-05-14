"use client";

export { configureSdkBrowser, getBrowserClient } from "./client";
export {
  signIn,
  signOut,
  getRawSession,
  onAuthChange,
  type SignInOptions,
  type RawSession,
} from "./auth";
export {
  fetchMemberInfoBrowser,
  getMemberSessionBrowser,
  clearMembershipCacheBrowser,
} from "./membership";
export {
  isFileSystemAccessSupported,
  pickWorkspaceFolder,
  getStoredHandle,
  clearStoredHandle,
  verifyHandlePermission,
  requestHandlePermission,
  getWorkspaceState,
  getOrCreateSubdirectory,
  writeJsonFile,
  readJsonFile,
  writeBlobFile,
  listDirectoryEntries,
} from "./workspace";
export {
  useMember,
  RequireMember,
  useLocalWorkspace,
  type UseMemberResult,
  type RequireMemberProps,
  type UseLocalWorkspaceResult,
} from "./react";
export type {
  MemberStatus,
  MemberTier,
  MemberInfo,
  TenantSession,
  ActiveMemberSession,
  SignedInButNotMemberSession,
  SignedOutSession,
  SdkBrowserConfig,
  WorkspaceStatus,
  WorkspaceState,
} from "../types";
