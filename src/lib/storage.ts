// Storage helpers. Server-only. Uploads provider output to Supabase and
// returns the stored path. Path convention: <user_id>/<...>.

import { createSupabaseServerClient } from "./supabase/server";

const OUTPUTS = "campaign-outputs";
const REFERENCES = "campaign-references";

export async function uploadOutputFromUrl(
  userId: string,
  campaignId: string,
  filename: string,
  remoteUrl: string,
  contentType: string,
): Promise<string> {
  const res = await fetch(remoteUrl);
  if (!res.ok) throw new Error(`fetch output failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const path = `${userId}/${campaignId}/${filename}`;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage.from(OUTPUTS).upload(path, buf, {
    contentType,
    upsert: true,
  });
  if (error) throw error;
  return path;
}

export async function uploadReferenceBlob(
  userId: string,
  filename: string,
  blob: Blob,
): Promise<string> {
  const path = `${userId}/${filename}`;
  const supabase = await createSupabaseServerClient();
  const arrayBuffer = await blob.arrayBuffer();
  const { error } = await supabase.storage.from(REFERENCES).upload(path, Buffer.from(arrayBuffer), {
    contentType: blob.type,
    upsert: true,
  });
  if (error) throw error;
  return path;
}

export async function signedUrl(
  bucket: "campaign-references" | "campaign-outputs",
  path: string,
  expiresInSec = 3600,
): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSec);
  if (error || !data?.signedUrl) throw error ?? new Error("signed-url-failed");
  return data.signedUrl;
}
