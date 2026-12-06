import Link from "next/link";
import { formatCents, platformConfig } from "@/lib/config";
import type { LiveJob } from "@/lib/data";

export const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;
export const serviceLabel = (id: string) =>
  platformConfig.services.find((s) => s.id === id)?.label ?? id;

/** Status pill shared by the Jobs / Routes / Orders lists. */
export function StatusChip({ status }: { status: string }) {
  return (
    <span className="shrink-0 rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-navy/70 ring-1 ring-navy/10">
      {statusLabel(status)}
    </span>
  );
}

/** One tappable job row (full-width on mobile) linking to /jobs/[id]. */
export default function JobListRow({
  job,
  showPrice = true,
  removalAction = false,
}: {
  job: LiveJob;
  showPrice?: boolean;
  /** Agent orders only: a completed install gets a one-tap removal
   *  shortcut that opens /order pre-filled from this job. */
  removalAction?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/jobs/${job.id}`}
        className="flex min-h-12 items-start justify-between gap-3 rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5 transition hover:ring-accent/40"
      >
        <div className="min-w-0">
          <p className="font-semibold">
            {job.address}
            {showPrice && job.priceCents != null
              ? ` — ${formatCents(job.priceCents)}`
              : ""}
          </p>
          <p className="text-sm text-navy/60">
            {job.city} · {serviceLabel(job.service)} · {job.scheduledDate}
            {job.partyLabel ? ` · ${job.partyLabel}` : ""}
          </p>
        </div>
        <StatusChip status={job.status} />
      </Link>
      {removalAction && (
        <div className="mt-1.5 pr-2 text-right">
          <Link
            href={`/order?removalOf=${job.id}`}
            className="text-sm font-semibold text-accent hover:underline"
          >
            Request removal →
          </Link>
        </div>
      )}
    </li>
  );
}
