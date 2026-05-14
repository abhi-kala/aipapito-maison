"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useMember } from "@/lib/tenant-sdk-next/client";
import { Button } from "@/components/ui/Button";

const items = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/generate", label: "New campaign" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/models", label: "Models" },
  { href: "/gallery", label: "Gallery" },
  { href: "/settings", label: "Settings" },
];

export function AppNav() {
  const pathname = usePathname();
  const { session, signOut } = useMember();
  const email = session?.state === "active" ? session.email : null;

  return (
    <header className="border-b border-ink-500 bg-ink-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link href="/dashboard" className="flex items-baseline gap-2 font-serif text-lg tracking-wide">
          <span>Maison</span>
          <span className="text-[10px] uppercase tracking-[0.2em] text-ink-400">aipapito</span>
        </Link>
        <nav className="flex items-center gap-1">
          {items.map((it) => {
            const active = pathname?.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition",
                  active ? "bg-ink-700 text-cream" : "text-ink-300 hover:text-ink-100",
                )}
              >
                {it.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 text-sm text-ink-300">
          {email && <span>{email}</span>}
          {email && (
            <Button size="sm" variant="ghost" onClick={() => void signOut()}>
              Sign out
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
