"use client";

/**
 * Soldview Track — the job photo for /jobs/[id].
 *
 * ONE photo per job, chosen by service (Chase's field rule, 2026-12-03):
 *   installation → the "Before photo" slot (jobs.before_photo_url)
 *   removal      → the "After photo" slot  (jobs.after_photo_url)
 *   anything else → a single "Job photo" slot (before_photo_url column)
 *
 * The photo IS the confirmation: when the assigned installer uploads
 * from en_route onward, the upload advances the job straight to
 * completed through advance_job() (migration …00005 records the
 * passed-through states as "auto — photo submitted" timeline events),
 * then fires the advisory AI photo check fire-and-forget. Photos live
 * in the PRIVATE `job-photos` bucket under jobs/<job_id>/… and render
 * via signed URLs. GPS alone is never proof — the photo is.
 *
 * Two presentations:
 *   variant="stage"   — run mode Stage 3 (v3.0): the camera card
 *                       from the owner's mockups — full-bleed photo
 *                       (or placeholder with corner brackets),
 *                       address + status overlaid, and a bottom
 *                       control bar whose big shutter button opens
 *                       the camera directly. The page only renders
 *                       this once the job is at the property
 *                       (arrived onward) — never before.
 *   variant="display" — watch mode: the photo (or a quiet placeholder)
 *                       with the AI badge, no card chrome.
 */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Lock,
  QrCode,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
} from "lucide-react";
import type { JobStatusId, ServiceId } from "@/lib/config";
import { photoSlotFor } from "@/lib/photoSlot";
import { getBrowserClient } from "@/lib/supabase/client";

/** Statuses from which an upload finishes the job (photo completion). */
const COMPLETABLE: JobStatusId[] = [
  "en_route",
  "arrived",
  "in_progress",
  "awaiting_photo_confirmation",
];

function AiBadge({
  verdict,
  note,
  aiConfigured,
  hasPhoto,
}: {
  verdict: string | null;
  note: string | null;
  aiConfigured: boolean;
  hasPhoto: boolean;
}) {
  if (!hasPhoto) return null;
  if (!verdict) {
    if (aiConfigured) return null; // check pending or not run — stay quiet
    return (
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-forest/60 ring-1 ring-forest/10">
        <ShieldQuestion className="h-4 w-4" aria-hidden /> AI check: not
        switched on yet
      </p>
    );
  }
  const good = verdict === "post_up" || verdict === "post_gone";
  const bad = verdict === "no_post" || verdict === "post_present";
  const text =
    verdict === "post_up"
      ? "AI check: post is up"
      : verdict === "post_gone"
        ? "AI check: post is gone"
        : verdict === "no_post"
          ? "AI check: couldn't see a post"
          : verdict === "post_present"
            ? "AI check: post still visible"
            : "AI check: inconclusive";
  return (
    <p
      className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
        good
          ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
          : bad
            ? "bg-red-50 text-red-800 ring-red-200"
            : "bg-cream text-forest/60 ring-forest/10"
      }`}
      title={note ?? undefined}
    >
      {good ? (
        <ShieldCheck className="h-4 w-4" aria-hidden />
      ) : bad ? (
        <ShieldAlert className="h-4 w-4" aria-hidden />
      ) : (
        <ShieldQuestion className="h-4 w-4" aria-hidden />
      )}
      {text}
      {note ? <span className="font-normal opacity-75">— {note}</span> : null}
    </p>
  );
}

export default function JobPhotos({
  jobId,
  service,
  status,
  beforePath,
  afterPath,
  beforeUrl,
  afterUrl,
  canUpload,
  photoAiVerdict,
  photoAiNote,
  aiConfigured,
  variant = "display",
  overlayAddress,
  overlayCity,
  overlayStatusLabel,
  qrHref = "#qr-scan",
  accessHref = "#job-messages",
}: {
  jobId: string;
  service: ServiceId;
  status: JobStatusId;
  beforePath: string | null;
  afterPath: string | null;
  beforeUrl: string | null;
  afterUrl: string | null;
  /** Viewer is the assigned installer and the job isn't finished. */
  canUpload: boolean;
  photoAiVerdict: string | null;
  photoAiNote: string | null;
  /** Server-known: OPENAI_API_KEY present (badge wording only). */
  aiConfigured: boolean;
  variant?: "stage" | "display";
  /** Stage variant (v3.0 camera card): the address + status chip
   *  overlaid on the photo, as in the owner's mockup. */
  overlayAddress?: string;
  overlayCity?: string;
  overlayStatusLabel?: string;
  /** Anchor targets for the camera card's QR / Access controls —
   *  they scroll to the existing scanner and messaging sections. */
  qrHref?: string;
  accessHref?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slot = photoSlotFor(service);
  const path = slot.kind === "before" ? beforePath : afterPath;
  const url = slot.kind === "before" ? beforeUrl : afterUrl;
  const willComplete = canUpload && COMPLETABLE.includes(status);
  const stage = variant === "stage";

  async function onFile(file: File) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const objectPath = `jobs/${jobId}/${slot.kind}-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("job-photos")
      .upload(objectPath, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setBusy(false);
      setError(
        uploadError.message.toLowerCase().includes("bucket")
          ? "Photo storage isn't live yet — the Tier 1 database step (migration 20261202000003) still needs to be applied in Supabase."
          : uploadError.message,
      );
      return;
    }
    const column =
      slot.kind === "before" ? "before_photo_url" : "after_photo_url";
    const { error: updateError } = await supabase
      .from("jobs")
      .update({ [column]: objectPath })
      .eq("id", jobId);
    if (updateError) {
      setBusy(false);
      setError(updateError.message);
      return;
    }

    // The photo is the confirmation: finish the job, then let the AI
    // check trail behind (advisory only, fire-and-forget).
    if (willComplete) {
      const { error: rpcError } = await supabase.rpc("advance_job", {
        p_job_id: jobId,
        p_to_status: "completed",
        p_note: "Photo submitted — job complete",
      });
      if (rpcError) {
        setBusy(false);
        setError(
          rpcError.message.includes("advance_job")
            ? "Photo saved, but finishing the job isn't live yet — the database step (migration 20261202000005) still needs to be applied in Supabase."
            : rpcError.message,
        );
        router.refresh();
        return;
      }
    }
    setBusy(false);
    void fetch("/api/photo-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, path: objectPath }),
    }).catch(() => {
      /* advisory only — a failed check never blocks the job */
    });
    router.refresh();
  }

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      {...(stage ? { capture: "environment" as const } : {})}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void onFile(f);
        e.target.value = "";
      }}
    />
  );

  const errorBox = error ? (
    <p className="mt-3 rounded-2xl bg-accent/10 p-3.5 text-sm font-medium text-accent-dark ring-1 ring-accent/30">
      {error}
    </p>
  ) : null;

  if (stage) {
    // ── v3.0 camera card (from the owner's mockup) ────────────────
    // Full-bleed photo (or camera placeholder with corner brackets),
    // address + status chip overlaid at the top, and a bottom
    // control bar: QR scan · big shutter · Access needed. The
    // shutter is the SAME capture/upload as always — the photo
    // still completes the job; only the presentation changed. The
    // QR and Access controls anchor to the existing scanner and
    // messaging sections below.
    const cornerCls = "pointer-events-none absolute h-9 w-9 border-white drop-shadow-[0_1px_2px_rgba(23,64,46,0.45)]";
    return (
      <div>
        {fileInput}
        <div className="relative overflow-hidden rounded-[28px] shadow-lg ring-1 ring-line">
          {url ? (
            // Signed storage URL — plain <img> is deliberate (next/image
            // would need the storage host allow-listed for a private bucket).
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={`${slot.label} for this job`}
              className="aspect-[4/5] w-full object-cover sm:aspect-[4/3]"
            />
          ) : (
            <div className="flex aspect-[4/5] w-full flex-col items-center justify-center bg-gradient-to-b from-sage-pale via-sage to-sage-mid px-6 text-center sm:aspect-[4/3]">
              <Camera className="h-12 w-12 text-forest/35" aria-hidden />
              <p className="mt-3 max-w-[16rem] text-sm font-medium text-forest/60">
                {path
                  ? "Photo on file — preview unavailable"
                  : "Frame the sign, then tap the shutter — uploading the photo finishes the job."}
              </p>
            </div>
          )}

          {/* corner brackets */}
          <span className={`${cornerCls} left-4 top-24 border-l-[3px] border-t-[3px] rounded-tl-2xl`} aria-hidden />
          <span className={`${cornerCls} right-4 top-24 border-r-[3px] border-t-[3px] rounded-tr-2xl`} aria-hidden />
          <span className={`${cornerCls} bottom-32 left-4 border-b-[3px] border-l-[3px] rounded-bl-2xl`} aria-hidden />
          <span className={`${cornerCls} bottom-32 right-4 border-b-[3px] border-r-[3px] rounded-br-2xl`} aria-hidden />

          {/* top overlay: address + status */}
          <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-forest-deep/70 via-forest-deep/30 to-transparent px-5 pb-10 pt-4">
            {overlayAddress && (
              <p className="font-display text-[1.45rem] font-semibold leading-tight text-white drop-shadow">
                {overlayAddress}
              </p>
            )}
            {overlayCity && (
              <p className="text-sm font-medium text-white/85 drop-shadow">
                {overlayCity}
              </p>
            )}
            {overlayStatusLabel && (
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-sage-pale px-3 py-1.5 text-[13px] font-bold text-forest shadow">
                ✓ {overlayStatusLabel}
              </span>
            )}
          </div>

          {/* bottom control bar */}
          <div className="absolute inset-x-0 bottom-0 bg-forest-deep/92 px-5 pb-5 pt-3 backdrop-blur-sm">
            <p className="text-center text-[15px] font-semibold text-white">
              {busy
                ? "Uploading…"
                : url || path
                  ? "Photo on file — tap the shutter to replace it"
                  : "Take photo to complete"}
            </p>
            <div className="mt-2.5 flex items-end justify-between">
              <a
                href={qrHref}
                className="flex w-20 flex-col items-center gap-1.5 text-white/90 transition hover:text-white"
              >
                <QrCode className="h-7 w-7" aria-hidden />
                <span className="text-xs font-medium">QR scan</span>
              </a>
              <button
                type="button"
                disabled={busy || !canUpload}
                onClick={() => inputRef.current?.click()}
                aria-label={`Take the ${slot.label.toLowerCase()} — uploading it finishes the job`}
                className="h-[4.4rem] w-[4.4rem] shrink-0 rounded-full bg-white shadow-lg ring-4 ring-accent/80 transition-transform duration-150 hover:scale-[1.03] active:scale-95 disabled:opacity-60"
              />
              <a
                href={accessHref}
                className="flex w-20 flex-col items-center gap-1.5 text-white/90 transition hover:text-white"
              >
                <Lock className="h-7 w-7" aria-hidden />
                <span className="text-xs font-medium">Access needed</span>
              </a>
            </div>
          </div>
        </div>
        <AiBadge
          verdict={photoAiVerdict}
          note={photoAiNote}
          aiConfigured={aiConfigured}
          hasPhoto={Boolean(path)}
        />
        {errorBox}
      </div>
    );
  }

  return (
    <div>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={`${slot.label} for this job`}
          className="aspect-[4/3] w-full rounded-3xl object-cover shadow-md ring-1 ring-forest/10"
        />
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-3xl bg-white/60 text-forest/40 ring-1 ring-forest/5">
          <Camera className="h-8 w-8" aria-hidden />
          <p className="mt-2 px-6 text-center text-sm">
            {path
              ? "Photo on file — preview unavailable"
              : `No ${slot.label.toLowerCase()} yet — it will appear here the moment it's taken.`}
          </p>
        </div>
      )}
      <AiBadge
        verdict={photoAiVerdict}
        note={photoAiNote}
        aiConfigured={aiConfigured}
        hasPhoto={Boolean(path)}
      />
      {fileInput}
      {canUpload && (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-forest px-4 py-3 text-base font-semibold text-white transition-transform duration-150 hover:bg-forest-deep active:scale-[0.98] disabled:opacity-60"
        >
          <Camera className="h-5 w-5" aria-hidden />
          {busy
            ? "Uploading…"
            : path
              ? `Replace ${slot.label.toLowerCase()}`
              : `Upload ${slot.label.toLowerCase()}`}
        </button>
      )}
      {errorBox}
    </div>
  );
}
