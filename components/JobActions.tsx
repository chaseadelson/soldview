"use client";

/**
 * Secondary actions for /jobs/[id] — everything that is NOT the
 * installer's current stage step (those live in JobStageActions):
 *
 *   Agent  → Cancel job (early states), Report a problem (dispute,
 *            from in_progress onward — including after completion; the
 *            photo completed the job, the dispute is the recourse).
 *   Admin  → Resolve a dispute (complete / cancel), cancel a stuck job.
 *
 * Every button calls advance_job() — the database validates the caller
 * and the transition and writes the timeline row. Rendered in the
 * agent's watch view and inside the collapsible Job details section.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JobStatusId } from "@/lib/config";
import { getBrowserClient } from "@/lib/supabase/client";

interface Action {
  to: JobStatusId;
  label: string;
  kind: "primary" | "danger";
}

export default function JobActions({
  jobId,
  status,
  isAgent,
  isAdmin,
}: {
  jobId: string;
  status: JobStatusId;
  /** Viewer is the job's agent. */
  isAgent: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actions: Action[] = [];

  if (isAgent) {
    if (
      status === "requested" ||
      status === "awaiting_acceptance" ||
      status === "accepted" ||
      status === "scheduled"
    ) {
      actions.push({ to: "cancelled", label: "Cancel job", kind: "danger" });
    }
    if (
      status === "in_progress" ||
      status === "awaiting_photo_confirmation" ||
      status === "completed"
    ) {
      actions.push({
        to: "disputed",
        label: "Report a problem",
        kind: "danger",
      });
    }
  }

  if (isAdmin) {
    if (status === "disputed") {
      actions.push(
        { to: "completed", label: "Resolve — mark completed", kind: "primary" },
        { to: "cancelled", label: "Resolve — cancel job", kind: "danger" },
      );
    } else if (status !== "completed" && status !== "cancelled") {
      actions.push({
        to: "cancelled",
        label: "Cancel job (admin)",
        kind: "danger",
      });
    }
  }

  if (actions.length === 0) return null;

  async function run(action: Action) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(action.label);
    setError(null);
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: action.to,
      p_note: null,
    });
    setBusy(null);
    if (rpcError) {
      setError(
        rpcError.message.includes("advance_job")
          ? "Status changes aren't live yet — the database step (migration 20261202000005) still needs to be applied in Supabase."
          : rpcError.message,
      );
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-col gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled={busy !== null}
            onClick={() => run(action)}
            className={
              action.kind === "primary"
                ? "min-h-12 w-full rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white transition-transform duration-150 hover:bg-forest-light active:scale-[0.98] disabled:opacity-60"
                : "min-h-12 w-full rounded-xl px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition-colors hover:bg-red-50 disabled:opacity-60"
            }
          >
            {busy === action.label ? "Working…" : action.label}
          </button>
        ))}
      </div>
      {error && (
        <p className="mt-3 rounded-xl bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}
    </div>
  );
}
