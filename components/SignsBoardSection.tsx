"use client";

/**
 * SignsBoardSection — the Signs board (components/screens/SignsBoard)
 * wired to live data on /agent/signs.
 *
 * The server page maps the agent's signs-out (lib/data.ts
 * getAgentSignsOut) into the board's Sign shape and hands over the
 * schematic map; this wrapper owns the one write: Mark as sold.
 *
 * Mark as sold persists jobs.sold_at (migration
 * 20261219000007_sign_sold_at). Until Chase pastes that migration the
 * column doesn't exist, the update errors, and the board fails soft:
 * an in-app note explains, nothing routes to the Sold screen, and the
 * board itself keeps working. On success the agent lands on the
 * Sold screen for that sign.
 */

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import SignsBoard, { type Sign } from "@/components/screens/SignsBoard";
import { getBrowserClient } from "@/lib/supabase/client";

export default function SignsBoardSection({
  signs,
  map,
  demo = false,
}: {
  signs: Sign[];
  /** The page's schematic map (already rendered server-side). */
  map?: ReactNode;
  /** Demo mode: no database behind the board — Mark as sold explains
   *  itself instead of writing. */
  demo?: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleMarkSold(sign: Sign) {
    if (busyId) return;
    if (demo) {
      setNote(
        "Demo mode — marking a sign sold saves once accounts are connected.",
      );
      return;
    }
    const supabase = getBrowserClient();
    if (!supabase) {
      setNote("Accounts aren't connected right now — try again shortly.");
      return;
    }
    setBusyId(sign.id);
    setNote(null);
    const { error } = await supabase
      .from("jobs")
      .update({ sold_at: new Date().toISOString() })
      .eq("id", sign.id);
    setBusyId(null);
    if (error) {
      setNote(
        "Mark as sold can't save yet — it needs a one-time database update (migration 20261219000007). The board works as-is until then.",
      );
      return;
    }
    router.push(`/agent/signs/${sign.id}/sold`);
  }

  if (signs.length === 0) {
    return (
      <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
        No signs out right now — when an install completes, the sign
        shows up here until its removal is done.
      </p>
    );
  }

  return (
    <div>
      {note && (
        <p
          role="status"
          className="mb-4 rounded-[20px] bg-card p-4 text-sm leading-relaxed text-forest/80 ring-1 ring-line"
        >
          {note}
        </p>
      )}
      <SignsBoard
        signs={signs}
        map={map}
        onMarkSold={(sign) => {
          void handleMarkSold(sign);
        }}
      />
    </div>
  );
}
