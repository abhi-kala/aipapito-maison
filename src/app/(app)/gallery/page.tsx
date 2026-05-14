import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SignedImage } from "@/components/SignedImage";

export default async function GalleryPage() {
  const supabase = await createSupabaseServerClient();
  const { data: images } = await supabase
    .from("generated_images")
    .select("id, campaign_id, storage_path, local_filename, created_at")
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl">Gallery</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(images ?? []).map((img) => (
          <Link key={img.id} href={`/campaigns/${img.campaign_id}`}>
            <SignedImage
              path={img.storage_path}
              alt={img.id}
              className="aspect-square w-full rounded object-cover transition hover:opacity-80"
            />
          </Link>
        ))}
      </div>
    </div>
  );
}
