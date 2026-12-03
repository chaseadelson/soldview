"use client";

/**
 * Next-step actions for /jobs/[id] — Chase's field flow (2026-12-03):
 *
 *   Accept → En route → take the job photo → the photo finishes the job.
 *
 * So the installer sees ONE prominent next step per state:
 *   requested / awaiting_acceptance → Accept job (+ Decline)
 *   accepted / scheduled            → En route
 *   en_route → awaiting_photo…      → the photo step below is the action
 *                                     (or "Finish job" if the photo is
 *                                     already on file)
 *   completed / cancelled           → nothing
 * The agent no longer confirms completion: they keep live status, the
 * photo, and "Report a problem" (dispute). Admins resolve disputes.
 * Every button calls advance_job() — the database validates the caller
 * and the transition and writes the timeline row.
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

const PHOTO_STATES: JobStatusId[] = [
  "en_route",
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];

export default function JobActions({
  jobId,
  status,
  isAgent,
  isInstaller,
  canClaim,
  isAdmin,
  photoReady,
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
  /** The job's required photo is already on file. */
  photoReady: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actions: Action[] = [];
  let installerHint: string | null = null;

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
    if (status === "accepted" || status === "scheduled") {
      actions.push({ to: "en_route", label: "En route", kind: "primary" });
    }
    if (PHOTO_STATES.includes(status)) {
      if (photoReady) {
        actions.push({
          to: "completed",
          label: "Finish job",
          kind: "primary",
          defaultNote: "Photo on file — job complete",
        });
      } else {
        installerHint =
          "Next step: take the job photo above — uploading it finishes the job.";
      }
    }
  }

  if (canClaim && (status === "requested" || status === "awaiting_acceptance")) {
    actions.push({ to: "accepted", label: "Claim & accept", kind: "primary" });
  }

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
      actions.push({ to: "cancelled", label: "Cancel job (admin)", kind: "danger" });
    }
  }

  if (actions.length === 0 && !installerHint) return null;

  async function run(action: Action) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(action.label);
    setError(null);
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: action.to,
      p_note: action.defaultNote ?? null,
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
    <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
      <h2 className="font-bold">Next step</h2>
      {installerHint && (
        <p className="mt-2 text-sm font-medium text-navy/70">{installerHint}</p>
      )}
      {actions.length > 0 && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              disabled={busy !== null}
              onClick={() => run(action)}
              className={
                action.kind === "primary"
                  ? "min-h-12 w-full rounded-md bg-accent px-4 py-3 text-base font-semibold text-white hover:bg-accent-dark disabled:opacity-60 sm:w-auto"
                  : action.kind === "danger"
                    ? "min-h-12 w-full rounded-md border border-red-300 px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 sm:w-auto"
                    : "min-h-12 w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60 sm:w-auto"
              }
            >
              {busy === action.label ? "Working…" : action.label}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}
    </section>
  );
}
