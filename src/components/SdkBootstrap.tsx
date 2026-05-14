"use client";

import { useEffect } from "react";
import { configureSdkBrowser } from "@/lib/tenant-sdk-next/client";

export function SdkBootstrap() {
  useEffect(() => {
    configureSdkBrowser({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
      supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    });
  }, []);
  return null;
}
