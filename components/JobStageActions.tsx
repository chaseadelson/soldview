"use client";

/**
 * JobStageActions — the installer's bottom-anchored next step in
 * /jobs/[id] run mode. One decision per screen, DoorDash-style:
 *
 *   requested / awaiting_acceptance → [Accept job]  (+ quiet Decline)
 *                                     or [Claim & accept] on the open board
 *   accepted / scheduled            → [Start trip]
 *   en_route                        → [I've arrived]
 *   arrived / in_progress /
 *   awaiting_photo_confirmation     → nothing while the photo is missing
 *                                     (the capture stage IS the action);
 *                                     [Finish job] once the photo is on file
 *   completed / cancelled           → nothing
 *
 * The `arrived` transition only fires from `en_route` (migration
 * …00005), so accepted/scheduled first takes the explicit Start trip
 * step — the same two-beat rhythm as DoorDash ("Start trip" →
 * "Arrived"). Every button calls advance_job(); the database validates
 * the caller and the transition and writes the timeline row.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { JobStatusId } from "@/lib/config";
import { getBrowserClient } from "@/lib/supabase/client";

const PHOTO_STATES: JobStatusId[] = [
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];

interface Cta {
  to: JobStatusId;
  label: string;
  note?: string;
}

export default function JobStageActions({
  jobId,
  status,
  isInstaller,
  canClaim,
  photoReady,
}: {
  jobId: string;
  status: JobStatusId;
  /** Viewer is the job's assigned installer. */
  isInstaller: boolean;
  /** Viewer is an installer and the job is unassigned — claimable. */
  canClaim: boolean;
  /** The job's required photo is already on file. */
  photoReady: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let cta: Cta | null = null;
  let showDecline = false;

  if (status === "requested" || status === "awaiting_acceptance") {
    if (isInstaller) {
      cta = { to: "accepted", label: "Accept job" };
      showDecline = true;
    } else if (canClaim) {
      cta = { to: "accepted", label: "Claim & accept" };
    }
  } else if (isInstaller && (status === "accepted" || status === "scheduled")) {
    cta = { to: "en_route", label: "Start trip" };
  } else if (isInstaller && status === "en_route") {
    cta = { to: "arrived", label: "I've arrived" };
  } else if (isInstaller && PHOTO_STATES.includes(status) && photoReady) {
    cta = {
      to: "completed",
      label: "Finish job",
      note: "Photo on file — job complete",
    };
  }

  if (!cta && !error) return null;

  async function run(action: Cta) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: action.to,
      p_note: action.note ?? null,
    });
    setBusy(false);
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

  async function decline() {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("advance_job", {
      p_job_id: jobId,
      p_to_status: "requested",
      p_note: "Installer declined — returned to the open board",
    });
    setBusy(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="sticky bottom-0 z-20 bg-gradient-to-t from-cream via-cream/95 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
      {error && (
        <p className="mb-3 rounded-2xl bg-accent/10 p-3.5 text-sm font-medium text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}
      {cta && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(cta)}
          className="min-h-14 w-full rounded-2xl bg-forest px-6 text-lg font-bold text-white shadow-lg shadow-forest/25 transition-transform duration-150 hover:bg-forest-deep active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? "Working…" : cta.label}
        </button>
      )}
      {showDecline && (
        <button
          type="button"
          disabled={busy}
          onClick={decline}
          className="mt-1.5 min-h-11 w-full rounded-2xl text-sm font-semibold text-forest/50 transition-colors hover:text-red-700 disabled:opacity-60"
        >
          Decline — send back to the open board
        </button>
      )}
    </div>
  );
}
