import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleSlash,
  Navigation,
  PackageMinus,
  ShieldAlert,
  Star,
} from "lucide-react";
import AutoRefresh from "@/components/AutoRefresh";
import AssetScanner from "@/components/AssetScanner";
import JobTracker, { type JobStage } from "@/components/screens/JobTracker";
import JobActions from "@/components/JobActions";
import JobMessaging, { type ThreadMessage } from "@/components/JobMessaging";
import JobPhotos from "@/components/JobPhotos";
import JobStageActions from "@/components/JobStageActions";
import { messageBody, messageKind } from "@/lib/jobMessages";
import { splitComposedNotes } from "@/lib/quickOrder";
import JobStepper from "@/components/JobStepper";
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

const PHOTO_STATES: JobStatusId[] = [
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];
const TERMINAL: JobStatusId[] = ["cancelled", "disputed"];

/**
 * The app's 11-state lifecycle on the JobTracker screen's 4 stages.
 * requested / awaiting_acceptance map to null — the job has no stage
 * yet, and the agent keeps the waiting view for those.
 */
function trackerStageFor(status: JobStatusId): JobStage | null {
  switch (status) {
    case "accepted":
    case "scheduled":
      return "accepted";
    case "en_route":
      return "en_route";
    case "arrived":
    case "in_progress":
    case "awaiting_photo_confirmation":
      return "arrived";
    case "completed":
      return "done";
    default:
      return null;
  }
}

function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?"
  );
}

const cardShadow =
  "shadow-[0_16px_44px_-18px_rgba(29,70,52,0.28)] ring-1 ring-forest/5";

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
      {children}
    </p>
  );
}

function DetailRows({ job }: { job: JobDetail }) {
  const rows: [string, string][] = [
    ["Service", serviceLabel(job.service)],
    [
      "Price",
      job.priceCents != null
        ? formatCents(job.priceCents)
        : "Quoted on acceptance",
    ],
    ...(job.bundle
      ? ([
          ["Pricing", "Install + Removal bundle — removal included"],
        ] as [string, string][])
      : []),
    ["Agent", job.agentName ?? "—"],
    [
      "Installer",
      job.installerBusiness ?? job.installerName ?? "Open board — unclaimed",
    ],
    ["Scheduled", job.scheduledDate],
    ["Posted", formatDateTime(job.createdAt)],
  ];
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div
          key={k}
          className="flex items-baseline justify-between gap-6 border-b border-forest/5 py-3 last:border-0 last:pb-0 first:pt-0"
        >
          <dt className="shrink-0 text-sm text-forest/55">{k}</dt>
          <dd className="text-right text-[15px] font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * /jobs/[id] — run mode (spec §6 + §9, redesigned 2026-12-03).
 *
 * The installer works the job as a sequence of full-screen stages,
 * DoorDash-style — one decision per screen, a dot-to-dot stepper
 * pinned in the forest band on top, the current step's action anchored
 * to the bottom:
 *
 *   Stage 1 Accept   requested / awaiting_acceptance
 *   Stage 2 En route accepted / scheduled → Start trip;
 *                    en_route → I've arrived (the `arrived` transition
 *                    only exists from en_route — migration …00005)
 *   Stage 3 Photo    arrived / in_progress /
 *                    awaiting_photo_confirmation — the photo UI does
 *                    not exist on the page before arrival; uploading
 *                    the photo completes the job (+ AI check trails)
 *   Stage 4 Done     completed — check, photo, AI badge, receipt
 *
 * Cancelled / disputed get a quiet terminal stage. Everything else —
 * parties, notes, timeline, receipt, review — lives in the
 * collapsible Job details section under the stage.
 *
 * The agent (and admin) get watch mode: the same stepper advancing
 * live (AutoRefresh polls + refetches on focus), a plain-words
 * headline, the photo when it lands, and Report a problem.
 * Visibility is RLS: anyone who isn't a party (or admin, or an
 * installer eyeing the open board) gets a 404.
 */
export default async function JobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-xl px-5 py-10">
        <h1 className="text-2xl font-bold">Job detail</h1>
        <p className="mt-3 rounded-3xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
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

  const canClaim =
    job.viewer.role === "installer" &&
    !job.installerId &&
    (job.status === "requested" || job.status === "awaiting_acceptance");
  const runMode = job.isInstaller || canClaim;
  const terminal = TERMINAL.includes(job.status);
  /** The agent's JobTracker stage (null pre-acceptance / for other
   *  viewers — they keep the watch view below). */
  const trackerStage =
    job.isAgent && !terminal ? trackerStageFor(job.status) : null;
  const slot = photoSlotFor(job.service);
  const photoReady = Boolean(
    slot.kind === "before" ? job.beforePhotoPath : job.afterPhotoPath,
  );
  const aiConfigured = Boolean(process.env.OPENAI_API_KEY);
  const backHref = runMode
    ? "/installer/jobs"
    : job.viewer.role
      ? roleHome[job.viewer.role]
      : "/";
  const mapsHref = `https://maps.apple.com/?daddr=${encodeURIComponent(
    `${job.address}, ${job.city}${job.zip ? ` ${job.zip}` : ""}`,
  )}`;

  const photoProps = {
    jobId: job.id,
    service: job.service,
    status: job.status,
    beforePath: job.beforePhotoPath,
    afterPath: job.afterPhotoPath,
    beforeUrl: job.beforePhotoUrl,
    afterUrl: job.afterPhotoUrl,
    photoAiVerdict: job.photoAiVerdict,
    photoAiNote: job.photoAiNote,
    aiConfigured,
  };

  // In-job messages live in job_events too (note prefixes, see
  // lib/jobMessages) — keep them out of the lifecycle timeline.
  const threadMessages: ThreadMessage[] = [];
  const timelineEvents = job.events.filter((e) => {
    const kind = messageKind(e.note);
    if (!kind) return true;
    threadMessages.push({
      id: e.id,
      kind,
      body: messageBody(e.note),
      actorLabel: e.actorLabel,
      createdAt: e.createdAt,
    });
    return false;
  });
  const canRequestAccess =
    job.isInstaller &&
    [
      "accepted",
      "scheduled",
      "en_route",
      "arrived",
      "in_progress",
      "awaiting_photo_confirmation",
    ].includes(job.status);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col">
      {!runMode && <AutoRefresh />}

      {/* ── Navy stage band: back link, service, dot-to-dot stepper ── */}
      <header className="rounded-b-[28px] bg-forest-deep px-5 pb-7 pt-5 text-white shadow-[0_18px_40px_-20px_rgba(29,70,52,0.55)]">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white/10 py-1.5 pl-2.5 pr-3.5 text-sm font-semibold text-white/85 ring-1 ring-white/15 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {runMode ? "Jobs" : "Dashboard"}
          </Link>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/60">
            {serviceLabel(job.service)}
          </p>
        </div>
        {!terminal && !trackerStage ? (
          <div className="mt-6">
            <JobStepper status={job.status} />
          </div>
        ) : (
          <p className="mt-6 inline-flex rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-white/85 ring-1 ring-white/20">
            {statusLabel(job.status)}
          </p>
        )}
      </header>

      {/* ── The stage — keyed by status so each advance replays the
             entrance animation ── */}
      <main
        key={job.status}
        className="animate-stage-in flex flex-1 flex-col px-5 py-8"
      >
        {terminal ? (
          <TerminalStage job={job} />
        ) : runMode ? (
          <>
            {(job.status === "requested" ||
              job.status === "awaiting_acceptance") && (
              <section>
                <Eyebrow>{canClaim ? "Open board" : "New job"}</Eyebrow>
                <h1 className="mt-3 text-[2.6rem] font-display font-semibold leading-[1.04] tracking-tight">
                  {job.address}
                </h1>
                <p className="mt-2 text-lg text-forest/55">
                  {job.city}
                  {job.zip ? ` ${job.zip}` : ""}
                </p>
                <div
                  className={`mt-7 rounded-3xl bg-card p-6 ${cardShadow}`}
                >
                  <DetailRows job={job} />
                </div>
                <p className="mt-5 px-1 text-sm leading-relaxed text-forest/55">
                  {canClaim
                    ? "This job is on the open board. Claim it and it's yours — the agent sees you on it right away."
                    : "This job was sent to you. Accept it and it's on your route — the agent sees you on it right away."}
                </p>
              </section>
            )}

            {(job.status === "accepted" ||
              job.status === "scheduled" ||
              job.status === "en_route") && (
              <section>
                <Eyebrow>
                  {job.status === "en_route" ? "On the way" : "Heading out"}
                </Eyebrow>
                <h1 className="mt-3 text-[2.6rem] font-display font-semibold leading-[1.04] tracking-tight">
                  {job.address}
                </h1>
                <p className="mt-2 text-lg text-forest/55">
                  {job.city}
                  {job.zip ? ` ${job.zip}` : ""} · {job.scheduledDate}
                </p>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-7 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white px-6 text-base font-bold text-forest ring-2 ring-forest/80 transition-transform duration-150 active:scale-[0.98]"
                >
                  <Navigation className="h-5 w-5" aria-hidden />
                  Open in Maps
                </a>
                <div
                  className={`mt-5 rounded-3xl bg-card p-6 ${cardShadow}`}
                >
                  <DetailRows job={job} />
                </div>
                <p className="mt-5 px-1 text-sm leading-relaxed text-forest/55">
                  {job.status === "en_route"
                    ? "When you pull up at the property, tap I've arrived — that's when the photo step opens."
                    : "Tap Start trip when you head out. The photo step stays closed until you're actually there."}
                </p>
              </section>
            )}

            {PHOTO_STATES.includes(job.status) && (
              <section>
                {/* v3.0 camera card: the photo stage IS the camera —
                    address + status overlaid, shutter in the control
                    bar. QR scan and Access needed anchor to the
                    sections below. */}
                <JobPhotos
                  {...photoProps}
                  canUpload
                  variant="stage"
                  overlayAddress={job.address}
                  overlayCity={`${job.city}${job.zip ? ` ${job.zip}` : ""}`}
                  overlayStatusLabel={statusLabel(job.status)}
                />
                <p className="mt-4 px-1 text-sm leading-relaxed text-forest/55">
                  {job.service === "installation"
                    ? "One before photo is the proof for this install — uploading it finishes the job."
                    : job.service === "removal"
                      ? "One after photo is the proof for this removal — uploading it finishes the job."
                      : "One job photo is the proof — uploading it finishes the job."}
                </p>
                <div id="qr-scan" className="mt-6 scroll-mt-24">
                  <AssetScanner
                    mode={job.service === "removal" ? "pickup" : "install"}
                    jobId={job.id}
                    jobAddress={`${job.address}, ${job.city}`}
                  />
                </div>
              </section>
            )}

            {job.status === "completed" && (
              <section className="flex flex-col">
                <div className="flex flex-col items-center pt-2 text-center">
                  <span className="flex h-24 w-24 items-center justify-center rounded-full bg-forest shadow-xl shadow-forest/25">
                    <Check
                      className="h-12 w-12 text-white"
                      strokeWidth={3}
                      aria-hidden
                    />
                  </span>
                  <h1 className="mt-6 text-[2rem] font-display font-semibold tracking-tight">
                    Job complete
                  </h1>
                  <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-forest/55">
                    Nice work — the photo is the proof, and the agent can
                    see it now.
                  </p>
                </div>
                <div className="mt-8">
                  <JobPhotos {...photoProps} canUpload={false} />
                </div>
                <div className="mt-6">
                  <Receipt job={job} />
                </div>
                <div className="mt-6">
                  <AssetScanner
                    mode={job.service === "removal" ? "pickup" : "install"}
                    jobId={job.id}
                    jobAddress={`${job.address}, ${job.city}`}
                  />
                </div>
                <Link
                  href="/installer/jobs"
                  className="mt-7 flex min-h-14 w-full items-center justify-center rounded-2xl bg-forest px-6 text-lg font-bold text-white shadow-lg shadow-forest/25 transition-transform duration-150 hover:bg-forest-light active:scale-[0.98]"
                >
                  Back to jobs
                </Link>
              </section>
            )}
          </>
        ) : trackerStage ? (
          <AgentTrackerStage
            job={job}
            stage={trackerStage}
            photoProps={photoProps}
          />
        ) : (
          <WatchStage job={job} photoProps={photoProps} />
        )}
      </main>

      {/* ── In-job messaging (round 2): access requests + replies ── */}
      {(job.isAgent || job.isInstaller) &&
        job.installerId &&
        job.status !== "cancelled" && (
          <div id="job-messages" className="mx-5 mb-6 scroll-mt-24">
            <JobMessaging
              jobId={job.id}
              status={job.status}
              viewer={job.isInstaller ? "installer" : "agent"}
              businessName={job.installerBusiness}
              address={`${job.address}, ${job.city}`}
              messages={threadMessages}
              canRequestAccess={canRequestAccess}
            />
          </div>
        )}

      {/* ── Job details — on demand, never competing with the step ── */}
      <details className="group mx-5 mb-10 rounded-3xl bg-card shadow-[0_10px_32px_-16px_rgba(29,70,52,0.22)] ring-1 ring-forest/5">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-6 py-4 text-[15px] font-bold marker:hidden [&::-webkit-details-marker]:hidden">
          Job details
          <ChevronDown
            className="h-5 w-5 text-forest/40 transition-transform duration-300 group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="space-y-7 px-6 pb-6 pt-1">
          <DetailRows job={job} />

          {job.notes && (
            <div>
              <h3 className="text-sm font-bold">Notes from the agent</h3>
              <p className="mt-2 whitespace-pre-line rounded-2xl bg-cream p-4 text-sm leading-relaxed text-forest/80">
                {job.notes}
              </p>
            </div>
          )}

          {job.status === "completed" && !runMode && <Receipt job={job} />}

          {job.review ? (
            <div>
              <h3 className="text-sm font-bold">Review</h3>
              <div
                className="mt-2 flex gap-0.5"
                aria-label={`${job.review.rating} of 5 stars`}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`h-5 w-5 ${n <= job.review!.rating ? "fill-accent text-accent" : "text-forest/25"}`}
                    aria-hidden
                  />
                ))}
              </div>
              {job.review.text && (
                <p className="mt-2 text-sm text-forest/80">{job.review.text}</p>
              )}
            </div>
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

          <div>
            <h3 className="text-sm font-bold">Timeline</h3>
            {timelineEvents.length === 0 ? (
              <p className="mt-2 text-sm text-forest/60">
                No timeline events yet — status changes will land here as
                they happen.
              </p>
            ) : (
              <ol className="mt-3.5">
                {timelineEvents.map((event, i) => (
                  <li
                    key={event.id}
                    className="relative flex gap-3 pb-5 last:pb-0"
                  >
                    {i < timelineEvents.length - 1 && (
                      <span
                        className="absolute left-[5px] top-3 h-full w-px bg-forest/10"
                        aria-hidden
                      />
                    )}
                    <span
                      className="mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-accent ring-4 ring-accent/15"
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {statusLabel(event.status)}
                        <span className="ml-2 font-normal text-forest/50">
                          {formatDateTime(event.createdAt)}
                          {event.actorLabel ? ` · ${event.actorLabel}` : ""}
                        </span>
                      </p>
                      {event.note && (
                        <p className="mt-0.5 whitespace-pre-line text-sm text-forest/70">
                          {event.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {job.isAdmin && !(terminal && job.status === "disputed") && (
            <div>
              <h3 className="mb-3 text-sm font-bold">Admin</h3>
              <JobActions
                jobId={job.id}
                status={job.status}
                isAgent={false}
                isAdmin
              />
            </div>
          )}
        </div>
      </details>

      {/* ── The installer's one next step, anchored to the bottom ── */}
      {runMode && !terminal && (
        <JobStageActions
          jobId={job.id}
          status={job.status}
          isInstaller={job.isInstaller}
          canClaim={canClaim}
          photoReady={photoReady}
        />
      )}
    </div>
  );
}

/**
 * Agent watch mode, tracked-job edition (v3.7): the JobTracker
 * screen (components/screens/JobTracker) carries the stage, the
 * installer and the agent's own note; the proof photo, the agent
 * actions and the one-tap removal stay below it, exactly as in the
 * watch view. Deliberately NOT passed:
 *  - etaMinutes — no live installer location exists yet.
 *  - map — real map tiles are a later maps-provider decision; the
 *    screen's placeholder shows.
 *  - installer phone — cross-user phone numbers are not readable by
 *    design (public_profiles exposes name + role only, migration
 *    …00004), so the call button stays hidden; messaging lives in
 *    the JobMessaging section under the stage.
 *  - onMessage — same reason: the messaging section is right below.
 */
function AgentTrackerStage({
  job,
  stage,
  photoProps,
}: {
  job: JobDetail;
  stage: JobStage;
  photoProps: Omit<
    ComponentProps<typeof JobPhotos>,
    "canUpload" | "variant"
  >;
}) {
  const installerName =
    job.installerBusiness ?? job.installerName ?? "Open board";
  const agentNote = splitComposedNotes(job.notes).notes || undefined;
  const showPhoto =
    Boolean(job.beforePhotoPath || job.afterPhotoPath) ||
    PHOTO_STATES.includes(job.status) ||
    job.status === "completed";

  return (
    <section>
      <JobTracker
        stage={stage}
        address={`${job.address}, ${job.city}`}
        service={serviceLabel(job.service)}
        installer={{
          name: installerName,
          initials: initialsOf(installerName),
          subtitle: job.installerId
            ? "Your installer"
            : "First available claims it",
        }}
        agentNote={agentNote}
        backHref="/agent"
      />

      {showPhoto && (
        <div className="mt-7">
          <JobPhotos {...photoProps} canUpload={false} />
        </div>
      )}

      <div className="mt-6">
        <JobActions
          jobId={job.id}
          status={job.status}
          isAgent
          isAdmin={false}
        />
      </div>

      {job.service === "installation" && job.status === "completed" && (
        <Link
          href={`/order?removalOf=${job.id}`}
          className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-forest px-6 text-base font-bold text-white shadow-lg shadow-forest/25 transition-transform duration-150 hover:bg-forest-light active:scale-[0.98]"
        >
          <PackageMinus className="h-5 w-5" aria-hidden />
          Request removal
        </Link>
      )}
      {job.service === "installation" && job.status === "completed" && (
        <p className="mt-3 px-1 text-center text-sm leading-relaxed text-forest/55">
          {job.bundle && !job.bundleRemovalBooked
            ? "This install was booked as an install + removal bundle — the removal is included, so requesting it books at $0. Same property, sign and notes, pre-filled for your review."
            : job.bundle && job.bundleRemovalBooked
              ? "This install's bundle removal has already been booked. A new removal opens pre-filled as usual, at the standard removal rate."
              : "One tap — the removal opens pre-filled from this install: same property, sign and notes, same installer. You review before it books."}
        </p>
      )}
    </section>
  );
}

/** Agent / admin watch mode — the same run, observed. */
function WatchStage({
  job,
  photoProps,
}: {
  job: JobDetail;
  photoProps: Omit<
    ComponentProps<typeof JobPhotos>,
    "canUpload" | "variant"
  >;
}) {
  const firstName = job.installerName?.split(" ")[0] ?? null;
  const who = firstName ?? job.installerBusiness ?? "Your installer";
  const s = job.status;

  const headline: { title: string; sub: string } =
    s === "requested" || s === "awaiting_acceptance"
      ? job.installerId
        ? {
            title: `Waiting for ${who} to accept`,
            sub: "You'll see it here the moment they do — this page updates itself.",
          }
        : {
            title: "Waiting for an installer",
            sub: "Your job is on the open board. You'll see it here the moment someone claims it.",
          }
      : s === "accepted" || s === "scheduled"
        ? {
            title: `${who} accepted`,
            sub: "Heading out soon — you'll see them on the way.",
          }
        : s === "en_route"
          ? {
              title: `${who} is on the way`,
              sub: "Sit tight — arrival is next.",
            }
          : s === "arrived"
            ? {
                title: "Arrived",
                sub: `${who} is at the property. The photo comes next.`,
              }
            : s === "in_progress"
              ? {
                  title: "Arrived — work under way",
                  sub: "The photo lands here the moment it's taken.",
                }
              : s === "awaiting_photo_confirmation"
                ? {
                    title: "Photo submitted",
                    sub: "Wrapping up — the photo completes the job.",
                  }
                : {
                    title: "Complete — photo verified",
                    sub: "The photo below is the proof of service.",
                  };

  const showPhoto =
    Boolean(job.beforePhotoPath || job.afterPhotoPath) ||
    PHOTO_STATES.includes(s) ||
    s === "completed";

  return (
    <section>
      <Eyebrow>
        {job.address} · {job.city}
      </Eyebrow>
      <h1 className="mt-3 text-[2rem] font-display font-semibold leading-tight tracking-tight">
        {headline.title}
      </h1>
      <p className="mt-2.5 text-[15px] leading-relaxed text-forest/55">
        {headline.sub}
      </p>

      {showPhoto && (
        <div className="mt-7">
          <JobPhotos {...photoProps} canUpload={false} />
        </div>
      )}

      <div className={`mt-7 rounded-3xl bg-card p-6 ${cardShadow}`}>
        <DetailRows job={job} />
      </div>

      {job.isAgent && (
        <div className="mt-6">
          <JobActions
            jobId={job.id}
            status={job.status}
            isAgent
            isAdmin={false}
          />
        </div>
      )}

      {job.isAgent &&
        job.service === "installation" &&
        job.status === "completed" && (
          <Link
            href={`/order?removalOf=${job.id}`}
            className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-forest px-6 text-base font-bold text-white shadow-lg shadow-forest/25 transition-transform duration-150 hover:bg-forest-light active:scale-[0.98]"
          >
            <PackageMinus className="h-5 w-5" aria-hidden />
            Request removal
          </Link>
        )}
      {job.isAgent &&
        job.service === "installation" &&
        job.status === "completed" && (
          <p className="mt-3 px-1 text-center text-sm leading-relaxed text-forest/55">
            {job.bundle && !job.bundleRemovalBooked
              ? "This install was booked as an install + removal bundle — the removal is included, so requesting it books at $0. Same property, sign and notes, pre-filled for your review."
              : job.bundle && job.bundleRemovalBooked
                ? "This install's bundle removal has already been booked. A new removal opens pre-filled as usual, at the standard removal rate."
                : "One tap — the removal opens pre-filled from this install: same property, sign and notes, same installer. You review before it books."}
          </p>
        )}
    </section>
  );
}

/** Cancelled / disputed — a quiet, dignified end state. */
function TerminalStage({ job }: { job: JobDetail }) {
  const cancelled = job.status === "cancelled";
  return (
    <section className="flex flex-col items-center pt-4 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-forest/5 ring-1 ring-forest/10">
        {cancelled ? (
          <CircleSlash className="h-11 w-11 text-forest/45" aria-hidden />
        ) : (
          <ShieldAlert className="h-11 w-11 text-forest/45" aria-hidden />
        )}
      </span>
      <h1 className="mt-6 text-[1.8rem] font-display font-semibold tracking-tight">
        {cancelled ? "This job was cancelled" : "This job is under review"}
      </h1>
      <p className="mt-2.5 max-w-xs text-[15px] leading-relaxed text-forest/55">
        {cancelled
          ? "Nothing more to do here. The full record is in Job details below."
          : "A problem was reported on this job. It's being looked at — the timeline in Job details has the full story."}
      </p>
      <p className="mt-5 text-sm font-semibold text-forest/70">
        {job.address} · {job.city}
      </p>
      {job.isAdmin && job.status === "disputed" && (
        <div className="mt-7 w-full text-left">
          <JobActions
            jobId={job.id}
            status={job.status}
            isAgent={false}
            isAdmin
          />
        </div>
      )}
    </section>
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
    ["Installer", job.installerBusiness ?? job.installerName ?? "—"],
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
    <section className={`rounded-3xl bg-card p-6 ${cardShadow}`}>
      <h2 className="font-bold">Proof of service</h2>
      <p className="mt-1 text-sm text-forest/60">
        Digital receipt — the job photo is the proof of service;
        uploading it completed the job.
      </p>
      <dl className="mt-4">
        {rows.map(([k, v]) => (
          <div
            key={k}
            className="flex justify-between gap-6 border-b border-forest/5 py-2.5 last:border-0 last:pb-0"
          >
            <dt className="text-sm text-forest/60">{k}</dt>
            <dd className="text-right text-sm font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {job.completionNotes && (
        <p className="mt-3 whitespace-pre-line text-sm text-forest/80">
          <span className="font-semibold">Completion notes:</span>{" "}
          {job.completionNotes}
        </p>
      )}
    </section>
  );
}
