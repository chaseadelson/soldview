"use client";

/**
 * One-tap job advance for the dashboard cards (installer home's
 * Next stop, the routes bottom-sheet card): calls the same
 * advance_job() RPC the job page's stage actions use — the database
 * validates the caller and the transition and writes the timeline
 * row. On success the page refreshes into the new state.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JobStatusId } from "@/lib/config";
import { getBrowserClient } from "@/lib/supabase/client";

export default function AdvanceJobButton({
  jobId,
  to,
  label,
  className = "",
}: {
  jobId: string;
  to: JobStatusId;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: to,
      p_note: null,
    });
    setBusy(false);
    if (rpcError) {
      setError(
        rpcError.message.includes("advance_job")
          ? "Status changes aren't live yet — open the job to continue."
          : rpcError.message,
      );
      return;
    }
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className={className}
      >
        {busy ? "Working…" : label}
      </button>
      {error && (
        <span className="mt-1.5 text-xs font-medium text-red-700">{error}</span>
      )}
    </span>
  );
}
