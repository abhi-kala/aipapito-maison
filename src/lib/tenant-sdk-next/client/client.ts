"use client";

// Browser Supabase client. Built on @supabase/ssr so cookies stay in sync
// with the server-side reader. Memoized so every component shares one client.

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SdkBrowserConfig } from "../types";

let _client: SupabaseClient | null = null;
let _config: SdkBrowserConfig | null = null;

export function configureSdkBrowser(config: SdkBrowserConfig): void {
  if (_client) {
    if (
      _config?.supabaseUrl === config.supabaseUrl &&
      _config?.supabasePublishableKey === config.supabasePublishableKey
    ) {
      return;
    }
    throw new Error(
      "tenant-sdk-next: configureSdkBrowser called twice with different credentials. Reload to switch tenants.",
    );
  }
  if (!config.supabaseUrl || !config.supabasePublishableKey) {
    throw new Error("tenant-sdk-next: configureSdkBrowser requires supabaseUrl and supabasePublishableKey");
  }
  _client = createBrowserClient(config.supabaseUrl, config.supabasePublishableKey);
  _config = config;
}

export function getBrowserClient(): SupabaseClient {
  if (!_client) {
    throw new Error(
      "tenant-sdk-next: not configured. Call configureSdkBrowser({ supabaseUrl, supabasePublishableKey }) at app startup.",
    );
  }
  return _client;
}

export function getBrowserConfig(): SdkBrowserConfig {
  if (!_config) throw new Error("tenant-sdk-next: not configured");
  return _config;
}

export function __resetBrowserForTests(): void {
  _client = null;
  _config = null;
}
