import { redirect } from "next/navigation";

// /generate is now an alias for the new-campaign wizard.
export default function GeneratePage() {
  redirect("/campaigns/new");
}
