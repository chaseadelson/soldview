/**
 * "Signs currently out" (agent experience round 2) — the agent's
 * installed signs that haven't come back yet, one card per listing:
 * proof-photo thumbnail, the follow-up actions (Remove — the
 * one-tap removal, Add a rider, Report a problem). Server-rendered;
 * the only client piece is the problem-report button.
 */

import Link from "next/link";
import { Camera, Plus } from "lucide-react";
import { LogoMark } from "@/components/Logo";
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
      <p className="mt-3 rounded-[20px] bg-card p-6 text-sm text-forest/70 ring-1 ring-line">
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
          className="rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line"
        >
          <div className="flex items-center gap-3.5">
            {sign.photoUrl ? (
              // Signed storage URL — plain <img> is deliberate (the
              // private bucket's host isn't allow-listed for next/image).
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sign.photoUrl}
                alt={`Proof photo for the sign at ${sign.job.address}`}
                className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-2xl object-cover ring-1 ring-line"
              />
            ) : (
              <span className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-2xl bg-sand ring-1 ring-line">
                <LogoMark className="h-9 w-9 opacity-70" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[1.15rem] font-semibold leading-snug">
                {sign.job.address}
              </p>
              <p className="mt-0.5 text-sm text-forest/60">
                Installed {sign.installedDate}
                {sign.job.partyLabel ? ` · ${sign.job.partyLabel}` : ""}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-sage-pale px-2.5 py-0.5 text-xs font-semibold text-forest">
                  Sign out
                </span>
                {sign.bundle &&
                  (sign.bundleRemovalBooked ? (
                    <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-xs font-semibold text-forest/60">
                      Removal included · booked
                    </span>
                  ) : (
                    <span className="rounded-full bg-forest px-2.5 py-0.5 text-xs font-semibold text-white">
                      Removal included
                    </span>
                  ))}
              </div>
            </div>
            <Link
              href={`/order?removalOf=${sign.job.id}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-card px-4 py-2.5 text-sm font-semibold text-forest ring-1 ring-forest/25 transition hover:bg-sand active:scale-[0.98]"
            >
              Remove
            </Link>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-sm text-forest/60">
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
            {sign.equipment.length > 0
              ? ` · ${sign.equipment.join(" + ")}`
              : ""}
          </p>

          {sign.placementNotes && (
            <p className="mt-2 rounded-xl bg-sand px-3 py-2 text-sm leading-relaxed text-forest/75">
              <span className="font-semibold text-forest">Placement notes: </span>
              {sign.placementNotes}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/70 pt-3">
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
