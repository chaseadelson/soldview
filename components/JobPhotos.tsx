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
 *   variant="stage"   — run mode Stage 3: a large dashed capture area
 *                       with a camera medallion; the whole area is the
 *                       button and it opens the camera directly. The
 *                       page only renders this once the job is at the
 *                       property (arrived onward) — never before.
 *   variant="display" — watch mode: the photo (or a quiet placeholder)
 *                       with the AI badge, no card chrome.
 */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ShieldCheck, ShieldAlert, ShieldQuestion } from "lucide-react";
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
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-navy/60 ring-1 ring-navy/10">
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
            : "bg-cream text-navy/60 ring-navy/10"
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
    return (
      <div>
        {fileInput}
        {url ? (
          <>
            {/* Signed storage URL — plain <img> is deliberate (next/image
                would need the storage host allow-listed for a private bucket). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`${slot.label} for this job`}
              className="aspect-[4/3] w-full rounded-3xl object-cover shadow-md ring-1 ring-navy/10"
            />
            <AiBadge
              verdict={photoAiVerdict}
              note={photoAiNote}
              aiConfigured={aiConfigured}
              hasPhoto={Boolean(path)}
            />
            {canUpload && (
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="mt-4 min-h-12 w-full rounded-2xl text-sm font-semibold text-navy/60 ring-1 ring-navy/15 transition-colors hover:text-navy disabled:opacity-60"
              >
                {busy ? "Uploading…" : `Replace ${slot.label.toLowerCase()}`}
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={busy || !canUpload}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-navy/25 bg-white/70 px-6 text-center shadow-sm transition-all duration-150 hover:border-accent/60 active:scale-[0.99] disabled:opacity-60"
          >
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent shadow-lg shadow-accent/30">
              <Camera className="h-9 w-9 text-white" aria-hidden />
            </span>
            <span className="mt-5 text-xl font-bold text-navy">
              {busy ? "Uploading…" : `Take the ${slot.label.toLowerCase()}`}
            </span>
            <span className="mt-1.5 text-sm text-navy/55">
              {path
                ? "Photo on file — preview unavailable"
                : "Tap to open the camera — uploading it finishes the job."}
            </span>
          </button>
        )}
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
          className="aspect-[4/3] w-full rounded-3xl object-cover shadow-md ring-1 ring-navy/10"
        />
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-3xl bg-white/60 text-navy/40 ring-1 ring-navy/5">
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
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-base font-semibold text-white transition-transform duration-150 hover:bg-accent-dark active:scale-[0.98] disabled:opacity-60"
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
