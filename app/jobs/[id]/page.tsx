import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";
import JobActions from "@/components/JobActions";
import JobPhotos from "@/components/JobPhotos";
import ReviewForm from "@/components/ReviewForm";
import { roleHome } from "@/lib/auth";
import { formatCents, platformConfig, type JobStatusId } from "@/lib/config";
import { getJobDetail, type JobDetail } from "@/lib/data";
import { photoSlotFor } from "@/lib/photoSlot";
import {
  createServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

const statusLabel = (id: string) =>
  platformConfig.jobStatuses.find((s) => s.id === id)?.label ?? id;
const serviceLabel = (id: string) =>
  platformConfig.services.find((s) => s.id === id)?.label ?? id;

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

const NO_UPLOAD: JobStatusId[] = ["completed", "cancelled", "disputed"];

/**
 * /jobs/[id] — one job, end to end (spec §6 + §9): details, parties,
 * photo proof (Soldview Track), the lifecycle actions, the timeline
 * rendered from job_events, and — once completed — the proof-of-service
 * receipt and the agent's review. Visibility is RLS: anyone who isn't
 * a party (or admin, or an installer eyeing the open board) gets a 404.
 */
export default async function JobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-bold">Job detail</h1>
        <p className="mt-3 rounded-xl bg-card p-6 text-sm text-navy/70 ring-1 ring-navy/5">
          Job pages are live-data only — in demo mode there&apos;s no
          database behind this link. Connect Supabase and real jobs open
          here with their timeline, photos and actions.
        </p>
      </div>
    );
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!user) redirect(`/login?next=/jobs/${id}`);

  const job = await getJobDetail(id);
  if (!job) notFound();

  const backHref = job.viewer.role ? roleHome[job.viewer.role] : "/";
  const canClaim =
    job.viewer.role === "installer" &&
    !job.installerId &&
    (job.status === "requested" || job.status === "awaiting_acceptance");
  const canUpload = job.isInstaller && !NO_UPLOAD.includes(job.status);
  const slot = photoSlotFor(job.service);
  const photoReady = Boolean(
    slot.kind === "before" ? job.beforePhotoPath : job.afterPhotoPath,
  );
  const aiConfigured = Boolean(process.env.OPENAI_API_KEY);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm font-semibold text-navy/60 hover:text-navy"
      >
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>

      {/* Header */}
      <div className="mt-4 rounded-xl bg-navy p-5 text-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{job.address}</h1>
            <p className="mt-0.5 text-sm text-white/70">
              {job.city}
              {job.zip ? ` ${job.zip}` : ""} · {serviceLabel(job.service)} ·{" "}
              {job.scheduledDate}
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/25">
            {statusLabel(job.status)}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-white/60">Price</dt>
            <dd className="mt-0.5 font-semibold">
              {job.priceCents != null
                ? formatCents(job.priceCents)
                : "Quoted on acceptance"}
            </dd>
          </div>
          <div>
            <dt className="text-white/60">Agent</dt>
            <dd className="mt-0.5 font-semibold">{job.agentName ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-white/60">Installer</dt>
            <dd className="mt-0.5 font-semibold">
              {job.installerBusiness ??
                job.installerName ??
                "Open board — unclaimed"}
            </dd>
          </div>
          <div>
            <dt className="text-white/60">Posted</dt>
            <dd className="mt-0.5 font-semibold">
              {formatDateTime(job.createdAt)}
            </dd>
          </div>
        </dl>
        {job.notes && (
          <p className="mt-4 whitespace-pre-line rounded-lg bg-white/5 p-3 text-sm text-white/85 ring-1 ring-white/10">
            {job.notes}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-4">
        <JobPhotos
          jobId={job.id}
          service={job.service}
          status={job.status}
          beforePath={job.beforePhotoPath}
          afterPath={job.afterPhotoPath}
          beforeUrl={job.beforePhotoUrl}
          afterUrl={job.afterPhotoUrl}
          canUpload={canUpload}
          photoAiVerdict={job.photoAiVerdict}
          photoAiNote={job.photoAiNote}
          aiConfigured={aiConfigured}
        />

        <JobActions
          jobId={job.id}
          status={job.status}
          isAgent={job.isAgent}
          isInstaller={job.isInstaller}
          canClaim={canClaim}
          isAdmin={job.isAdmin}
          photoReady={photoReady}
        />

        {job.status === "completed" && <Receipt job={job} />}

        {job.review ? (
          <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
            <h2 className="font-bold">Review</h2>
            <div className="mt-2 flex gap-0.5" aria-label={`${job.review.rating} of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-5 w-5 ${n <= job.review!.rating ? "fill-accent text-accent" : "text-navy/25"}`}
                  aria-hidden
                />
              ))}
            </div>
            {job.review.text && (
              <p className="mt-2 text-sm text-navy/80">{job.review.text}</p>
            )}
          </section>
        ) : (
          job.status === "completed" &&
          job.isAgent &&
          job.installerId && (
            <ReviewForm
              jobId={job.id}
              installerId={job.installerId}
              installerLabel={job.installerBusiness ?? "the installer"}
            />
          )
        )}

        {/* Timeline */}
        <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
          <h2 className="font-bold">Timeline</h2>
          {job.events.length === 0 ? (
            <p className="mt-2 text-sm text-navy/60">
              No timeline events yet — status changes will land here as
              they happen.
            </p>
          ) : (
            <ol className="mt-4 space-y-0">
              {job.events.map((event, i) => (
                <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < job.events.length - 1 && (
                    <span className="absolute left-[5px] top-3 h-full w-px bg-navy/10" aria-hidden />
                  )}
                  <span className="mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-accent ring-4 ring-accent/15" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {statusLabel(event.status)}
                      <span className="ml-2 font-normal text-navy/50">
                        {formatDateTime(event.createdAt)}
                        {event.actorLabel ? ` · ${event.actorLabel}` : ""}
                      </span>
                    </p>
                    {event.note && (
                      <p className="mt-0.5 whitespace-pre-line text-sm text-navy/70">
                        {event.note}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

/** Proof-of-service receipt — the agent's confirmation record. */
function Receipt({ job }: { job: JobDetail }) {
  const at = (status: JobStatusId) =>
    job.events.find((e) => e.status === status)?.createdAt;
  const rows: [string, string][] = [
    ["Service", serviceLabel(job.service)],
    ["Property", `${job.address}, ${job.city}${job.zip ? ` ${job.zip}` : ""}`],
    ["Agent", job.agentName ?? "—"],
    [
      "Installer",
      job.installerBusiness ?? job.installerName ?? "—",
    ],
    ["Price", job.priceCents != null ? formatCents(job.priceCents) : "—"],
    ["Posted", formatDateTime(job.createdAt)],
  ];
  const accepted = at("accepted");
  const submitted = at("awaiting_photo_confirmation");
  const completed = at("completed");
  if (accepted) rows.push(["Accepted", formatDateTime(accepted)]);
  if (submitted) rows.push(["Photo submitted", formatDateTime(submitted)]);
  if (completed) rows.push(["Completed", formatDateTime(completed)]);
  if (job.beforePhotoPath) rows.push(["Before photo", "On file"]);
  if (job.afterPhotoPath) rows.push(["After photo", "On file"]);

  return (
    <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
      <h2 className="font-bold">Proof of service</h2>
      <p className="mt-1 text-sm text-navy/60">
        Digital receipt — the job photo above is the proof of service;
        uploading it completed the job.
      </p>
      <dl className="mt-4 space-y-2.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6 border-b border-navy/5 pb-2">
            <dt className="text-navy/60">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {job.completionNotes && (
        <p className="mt-3 whitespace-pre-line text-sm text-navy/80">
          <span className="font-semibold">Completion notes:</span>{" "}
          {job.completionNotes}
        </p>
      )}
    </section>
  );
}
