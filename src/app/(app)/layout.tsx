import { redirect } from "next/navigation";
import { getMemberSessionServer } from "@/lib/tenant-sdk-next/server";
import { AppNav } from "@/components/nav/AppNav";
import { Upsell } from "@/components/upsell/Upsell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getMemberSessionServer();

  if (session.state === "signed-out") {
    redirect("/");
  }

  return (
    <div className="min-h-screen">
      <AppNav />
      <main className="mx-auto max-w-6xl px-6 py-8">
        {session.state === "signed-in-not-member" ? <Upsell reason={session.reason} /> : children}
      </main>
    </div>
  );
}
