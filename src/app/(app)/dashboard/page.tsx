import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const { data: campaigns } = await supabase
    .from("campaigns")
    .select("id, title, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  const { count: modelsCount } = await supabase
    .from("model_profiles")
    .select("id", { count: "exact", head: true });

  const { count: imagesCount } = await supabase
    .from("generated_images")
    .select("id", { count: "exact", head: true });

  return (
    <div className="space-y-8">
      <h1 className="font-serif text-3xl">Welcome back.</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/generate">
          <Card className="hover:border-gold">
            <h2 className="font-serif text-lg">Start a new campaign</h2>
            <p className="mt-2 text-sm text-ink-300">
              Open the creative director chat. Talk through the idea, lock the prompt, generate.
            </p>
          </Card>
        </Link>
        <Link href="/models">
          <Card className="hover:border-gold">
            <h2 className="font-serif text-lg">Model Library</h2>
            <p className="mt-2 text-sm text-ink-300">{modelsCount ?? 0} saved profiles.</p>
          </Card>
        </Link>
        <Link href="/gallery">
          <Card className="hover:border-gold">
            <h2 className="font-serif text-lg">Gallery</h2>
            <p className="mt-2 text-sm text-ink-300">{imagesCount ?? 0} images saved.</p>
          </Card>
        </Link>
      </div>

      <section>
        <h2 className="mb-3 font-serif text-xl">Recent campaigns</h2>
        {!campaigns?.length ? (
          <p className="text-sm text-ink-300">No campaigns yet. Start one from Generate.</p>
        ) : (
          <ul className="space-y-2">
            {campaigns.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/campaigns/${c.id}`}
                  className="block rounded-md border border-ink-500 bg-ink-700/30 px-4 py-3 text-sm hover:border-gold"
                >
                  <span className="font-medium">{c.title}</span>
                  <span className="ml-2 text-ink-300">{new Date(c.created_at).toLocaleDateString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
