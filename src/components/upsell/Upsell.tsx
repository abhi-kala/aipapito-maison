import Link from "next/link";

export function Upsell({
  reason,
}: {
  reason: "no-row" | "cancelled" | "past_due" | "signed-out" | "inactive";
}) {
  const HUB = process.env.NEXT_PUBLIC_HUB_UPSELL_URL ?? "https://app.aipapito.com";
  return (
    <div className="mx-auto mt-24 max-w-md rounded-lg border border-ink-500 bg-ink-700/40 p-8 text-center">
      <h1 className="font-serif text-2xl">Membership inactive</h1>
      <p className="mt-3 text-ink-300">
        Your aipapito membership is needed to generate. Your gallery and models stay readable.
      </p>
      <p className="mt-1 text-xs text-ink-300/70">Reason: {reason}</p>
      <Link
        href={HUB}
        className="mt-6 inline-block rounded-md bg-gold px-5 py-2 text-sm font-medium text-ink-900"
      >
        Renew membership
      </Link>
    </div>
  );
}
