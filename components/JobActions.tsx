"use client";

/**
 * Lifecycle actions for /jobs/[id].
 *
 * Every button calls the advance_job() RPC (migration
 * 20261202000004): the database validates that the caller is the
 * right party and that the transition is legal, updates jobs.status,
 * and writes the job_events timeline row — the client never writes
 * status directly. If the RPC doesn't exist yet (migration not
 * applied), the error says so instead of failing silently.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JobStatusId } from "@/lib/config";
import { getBrowserClient } from "@/lib/supabase/client";

interface Action {
  to: JobStatusId;
  label: string;
  kind: "primary" | "secondary" | "danger";
  defaultNote?: string;
}

export default function JobActions({
  jobId,
  status,
  isAgent,
  isInstaller,
  canClaim,
  isAdmin,
}: {
  jobId: string;
  status: JobStatusId;
  /** Viewer is the job's agent. */
  isAgent: boolean;
  /** Viewer is the job's assigned installer. */
  isInstaller: boolean;
  /** Viewer is an installer and the job is unassigned — claimable. */
  canClaim: boolean;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actions: Action[] = [];

  if (isInstaller) {
    if (status === "requested" || status === "awaiting_acceptance") {
      actions.push(
        { to: "accepted", label: "Accept job", kind: "primary" },
        {
          to: "requested",
          label: "Decline — back to open board",
          kind: "danger",
          defaultNote: "Installer declined — returned to the open board",
        },
      );
    }
    if (status === "accepted") {
      actions.push(
        { to: "scheduled", label: "Confirm schedule", kind: "secondary" },
        { to: "en_route", label: "Start travel", kind: "primary" },
      );
    }
    if (status === "scheduled") {
      actions.push({ to: "en_route", label: "Start travel", kind: "primary" });
    }
    if (status === "en_route") {
      actions.push({ to: "arrived", label: "I've arrived", kind: "primary" });
    }
    if (status === "arrived") {
      actions.push({ to: "in_progress", label: "Start work", kind: "primary" });
    }
    if (status === "in_progress") {
      actions.push({
        to: "awaiting_photo_confirmation",
        label: "Submit for confirmation",
        kind: "primary",
      });
    }
  }

  if (canClaim && (status === "requested" || status === "awaiting_acceptance")) {
    actions.push({ to: "accepted", label: "Claim & accept", kind: "primary" });
  }

  if (isAgent) {
    if (status === "awaiting_photo_confirmation") {
      actions.push(
        { to: "completed", label: "Confirm completion", kind: "primary" },
        { to: "in_progress", label: "Request correction", kind: "secondary" },
      );
    }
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
      actions.push({ to: "disputed", label: "Dispute", kind: "danger" });
    }
  }

  if (isAdmin) {
    if (status === "disputed") {
      actions.push(
        { to: "completed", label: "Resolve — mark completed", kind: "primary" },
        { to: "cancelled", label: "Resolve — cancel job", kind: "danger" },
      );
    } else if (status !== "completed" && status !== "cancelled") {
      actions.push({ to: "cancelled", label: "Cancel job (admin)", kind: "danger" });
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
      p_note: note.trim() || action.defaultNote || null,
    });
    setBusy(null);
    if (rpcError) {
      setError(
        rpcError.message.includes("advance_job")
          ? "Status changes aren't live yet — the Tier 1 database step (migration 20261202000004) still needs to be applied in Supabase."
          : rpcError.message,
      );
      return;
    }
    setNote("");
    router.refresh();
  }

  return (
    <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
      <h2 className="font-bold">Actions</h2>
      <label className="mt-3 block text-sm font-medium" htmlFor="action-note">
        Note <span className="text-navy/50">(optional — saved to the timeline)</span>
      </label>
      <input
        id="action-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Gate code confirmed, running 10 minutes early…"
        className="mt-1 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
      />
      <div className="mt-4 flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            disabled={busy !== null}
            onClick={() => run(action)}
            className={
              action.kind === "primary"
                ? "rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-60"
                : action.kind === "danger"
                  ? "rounded-md border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  : "rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
            }
          >
            {busy === action.label ? "Working…" : action.label}
          </button>
        ))}
      </div>
      {error && (
        <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}
    </section>
  );
}
