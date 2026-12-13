"use client";

/**
 * "Report a problem" for a sign that's currently out (agent
 * experience round 2). Follows the app's existing pattern exactly:
 * the job page's Report a problem runs through advance_job() into
 * the disputed state, and advance_job writes the timeline entry —
 * so the problem lands in job_events with the agent's description
 * in the note, where the installer sees it on the job. No new
 * lifecycle states, no side channel.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/client";

export default function ReportProblemButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const note = text.trim()
      ? `Problem reported by the agent: ${text.trim()}`
      : "Problem reported by the agent";
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: "disputed",
      p_note: note,
    });
    setBusy(false);
    if (rpcError) {
      setError(
        rpcError.message.includes("advance_job")
          ? "Problem reports aren't live yet — the database step (migration 20261202000005) still needs to be applied in Supabase."
          : rpcError.message,
      );
      return;
    }
    setDone(true);
    router.refresh();
  }

  if (done) {
    return (
      <p className="text-sm font-semibold text-accent-dark">
        Problem reported — it&apos;s on the job for the installer.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-red-700 hover:underline"
      >
        Report a problem
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg bg-red-50 p-3 ring-1 ring-red-200">
      <label className="block text-sm font-medium" htmlFor={`problem-${jobId}`}>
        What&apos;s wrong with this sign?
      </label>
      <textarea
        id={`problem-${jobId}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        placeholder="e.g. Panel is leaning after the storm"
        className="mt-1.5 w-full rounded-md border border-red-200 bg-white px-3 py-2 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-200"
      />
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="min-h-10 rounded-md bg-red-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
        >
          {busy ? "Reporting…" : "Send report"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="min-h-10 rounded-md px-3.5 py-2 text-sm font-semibold text-forest/70 hover:bg-white"
        >
          Cancel
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
