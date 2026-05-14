"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { starCampaign } from "@/actions/star-campaign";
import { deleteCampaign } from "@/actions/delete-campaign";
import { removeCampaignFolder } from "@/lib/local-fs";

export interface CampaignRow {
  id: string;
  title: string;
  local_folder_slug: string | null;
  created_at: string;
  starred_at: string | null;
}

export function CampaignsList({ initial }: { initial: CampaignRow[] }) {
  const [items, setItems] = useState<CampaignRow[]>(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [_, start] = useTransition();

  function toggleStar(c: CampaignRow) {
    const next = !c.starred_at;
    // Optimistic
    setItems((xs) =>
      xs
        .map((x) =>
          x.id === c.id
            ? { ...x, starred_at: next ? new Date().toISOString() : null }
            : x,
        )
        .sort((a, b) => {
          const aStar = a.starred_at ? Date.parse(a.starred_at) : 0;
          const bStar = b.starred_at ? Date.parse(b.starred_at) : 0;
          if (aStar !== bStar) return bStar - aStar;
          return Date.parse(b.created_at) - Date.parse(a.created_at);
        }),
    );
    start(async () => {
      try {
        await starCampaign({ campaignId: c.id, starred: next });
      } catch (e) {
        setErr(e instanceof Error ? e.message : "star failed");
        // Roll back optimistic update
        setItems((xs) =>
          xs.map((x) => (x.id === c.id ? { ...x, starred_at: c.starred_at } : x)),
        );
      }
    });
  }

  async function handleDelete(c: CampaignRow) {
    const ok = window.confirm(
      `Delete campaign "${c.title}" permanently? This removes the cloud copy, the database rows, and the local folder. Cannot be undone.`,
    );
    if (!ok) return;
    setBusyId(c.id);
    setErr(null);
    try {
      const r = await deleteCampaign({ campaignId: c.id });
      // Best-effort local folder cleanup. Silently no-ops if folder permission
      // is not granted or the folder doesn't exist on this device.
      if (r.localFolderSlug) {
        try {
          await removeCampaignFolder(r.localFolderSlug);
        } catch (le) {
          console.warn("local folder removal failed", le);
        }
      }
      setItems((xs) => xs.filter((x) => x.id !== c.id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const starred = items.filter((c) => c.starred_at);
  const rest = items.filter((c) => !c.starred_at);

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Campaigns</h1>

      {err && (
        <p className="rounded border border-red-500 bg-red-500/10 p-3 text-sm text-red-300">
          {err}
        </p>
      )}

      {items.length === 0 && (
        <p className="text-sm text-ink-300">
          No campaigns yet.{" "}
          <Link href="/generate" className="underline">
            Start one
          </Link>
          .
        </p>
      )}

      {starred.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-gold">
            ★ Pinned
          </h2>
          <CampaignGrid
            campaigns={starred}
            busyId={busyId}
            onStar={toggleStar}
            onDelete={handleDelete}
          />
        </section>
      )}

      {rest.length > 0 && (
        <section>
          {starred.length > 0 && (
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-300">
              All campaigns
            </h2>
          )}
          <CampaignGrid
            campaigns={rest}
            busyId={busyId}
            onStar={toggleStar}
            onDelete={handleDelete}
          />
        </section>
      )}
    </div>
  );
}

function CampaignGrid({
  campaigns,
  busyId,
  onStar,
  onDelete,
}: {
  campaigns: CampaignRow[];
  busyId: string | null;
  onStar: (c: CampaignRow) => void;
  onDelete: (c: CampaignRow) => void;
}) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {campaigns.map((c) => {
        const isStarred = !!c.starred_at;
        return (
          <li key={c.id}>
            <Card
              className={cn(
                "relative hover:border-gold",
                isStarred && "border-l-4 border-l-gold",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <Link href={`/campaigns/${c.id}`} className="min-w-0 flex-1">
                  <h2 className="font-serif text-lg">{c.title}</h2>
                  <p className="mt-1 text-xs text-ink-300">
                    {new Date(c.created_at).toLocaleDateString()} ·{" "}
                    {c.local_folder_slug ?? "no slug"}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => onStar(c)}
                  aria-label={isStarred ? "Unstar" : "Star"}
                  title={isStarred ? "Unstar (unpin from top)" : "Star (pin to top)"}
                  className={cn(
                    "shrink-0 rounded p-1 text-xl leading-none transition",
                    isStarred ? "text-gold" : "text-ink-300 hover:text-gold",
                  )}
                >
                  {isStarred ? "★" : "☆"}
                </button>
              </div>
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onDelete(c)}
                  disabled={busyId === c.id}
                  className="text-red-400 hover:bg-red-500/10"
                >
                  {busyId === c.id ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
