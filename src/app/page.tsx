import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SignInPanel } from "@/components/SignIn";

export default async function MarketingRoot() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getSession();
  if (data.session?.user?.email) redirect("/dashboard");
  return <SignInPanel />;
}
