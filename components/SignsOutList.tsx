/**
 * "Signs currently out" (agent experience round 2) — the agent's
 * installed signs that haven't come back yet, one row per listing:
 * status, the install's proof, and the follow-up actions (Request
 * removal, Add a rider, Report a problem). Server-rendered; the only
 * client piece is the problem-report button.
 */

import Link from "next/link";
import { Camera, PackageMinus, Plus } from "lucide-react";
import type { SignOut } from "@/lib/data";
import ReportProblemButton from "./ReportProblemButton";

export default function SignsOutList({
  signs,
  demo = false,
}: {
  signs: SignOut[];
  /** Demo mode: no database behind the actions — the report button
   *  (which writes) is hidden; the order links open the demo flow. */
  demo?: boolean;
}) {
  if (signs.length === 0) {
    return (
      <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
        No signs out right now — when an install completes, the sign
        shows up here until its removal is done.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-3">
      {signs.map((sign) => (
        <li
          key={sign.job.id}
          className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{sign.job.address}</p>
              <p className="text-sm text-navy/60">
                {sign.job.city} ·{" "}
                {sign.equipment.length > 0
                  ? sign.equipment.join(" + ")
                  : "Sign"}{" "}
                · out since {sign.installedDate}
                {sign.job.partyLabel ? ` · ${sign.job.partyLabel}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                Sign out
              </span>
              {sign.bundle &&
                (sign.bundleRemovalBooked ? (
                  <span className="rounded-full bg-navy/10 px-2.5 py-1 text-xs font-semibold text-navy/60">
                    Removal included · booked
                  </span>
                ) : (
                  <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-white">
                    Removal included
                  </span>
                ))}
            </div>
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-sm text-navy/60">
            <Camera className="h-4 w-4 shrink-0" aria-hidden />
            {sign.hasProofPhoto ? (
              <>
                Proof photo on file —{" "}
                <Link
                  href={`/jobs/${sign.job.id}`}
                  className="font-semibold text-accent-dark hover:underline"
                >
                  view it on the job
                </Link>
              </>
            ) : (
              "No proof photo on file for this install"
            )}
          </p>

          {sign.placementNotes && (
            <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-sm leading-relaxed text-navy/70">
              <span className="font-semibold text-navy">Placement notes: </span>
              {sign.placementNotes}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy/5 pt-3">
            <Link
              href={`/order?removalOf=${sign.job.id}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-dark hover:underline"
            >
              <PackageMinus className="h-4 w-4" aria-hidden /> Request removal
            </Link>
            <Link
              href={`/order?riderOf=${sign.job.id}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-dark hover:underline"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add a rider
            </Link>
            {!demo && <ReportProblemButton jobId={sign.job.id} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
