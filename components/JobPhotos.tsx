"use client";

/**
 * Soldview Track — before/after proof photos for /jobs/[id].
 *
 * Photos live in the PRIVATE `job-photos` storage bucket (migration
 * 20261202000003) under jobs/<job_id>/…; the page renders them via
 * signed URLs and jobs.before_photo_url / after_photo_url hold the
 * object paths. The assigned installer uploads from here; the storage
 * policies (and the jobs update policies) decide who may write.
 * GPS alone is never proof — the photos are.
 */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";

function PhotoSlot({
  jobId,
  kind,
  path,
  url,
  canUpload,
  onError,
}: {
  jobId: string;
  kind: "before" | "after";
  path: string | null;
  url: string | null;
  canUpload: boolean;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const label = kind === "before" ? "Before" : "After";

  async function onFile(file: File) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const objectPath = `jobs/${jobId}/${kind}-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("job-photos")
      .upload(objectPath, file, { upsert: true, contentType: file.type });
    if (uploadError) {
      setBusy(false);
      onError(
        uploadError.message.toLowerCase().includes("bucket")
          ? "Photo storage isn't live yet — the Tier 1 database step (migration 20261202000003) still needs to be applied in Supabase."
          : uploadError.message,
      );
      return;
    }
    const column = kind === "before" ? "before_photo_url" : "after_photo_url";
    const { error: updateError } = await supabase
      .from("jobs")
      .update({ [column]: objectPath })
      .eq("id", jobId);
    setBusy(false);
    if (updateError) {
      onError(updateError.message);
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <p className="text-sm font-semibold">{label} photo</p>
      {url ? (
        // Signed storage URL — plain <img> is deliberate (next/image
        // would need the storage host allow-listed for a private bucket).
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={`${label} photo for this job`}
          className="mt-2 aspect-[4/3] w-full rounded-lg object-cover ring-1 ring-navy/10"
        />
      ) : (
        <div className="mt-2 flex aspect-[4/3] w-full flex-col items-center justify-center rounded-lg bg-cream text-navy/40 ring-1 ring-navy/5">
          <Camera className="h-8 w-8" aria-hidden />
          <p className="mt-2 text-sm">
            {path ? "Photo on file — preview unavailable" : `No ${kind} photo yet`}
          </p>
        </div>
      )}
      {canUpload && (
        <div className="mt-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="rounded-md border border-navy/15 px-3.5 py-2 text-sm font-semibold hover:bg-navy/5 disabled:opacity-60"
          >
            {busy ? "Uploading…" : path ? `Replace ${kind} photo` : `Upload ${kind} photo`}
          </button>
        </div>
      )}
    </div>
  );
}

export default function JobPhotos({
  jobId,
  beforePath,
  afterPath,
  beforeUrl,
  afterUrl,
  canUpload,
}: {
  jobId: string;
  beforePath: string | null;
  afterPath: string | null;
  beforeUrl: string | null;
  afterUrl: string | null;
  canUpload: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
      <h2 className="font-bold">Photo proof</h2>
      <p className="mt-1 text-sm text-navy/60">
        Timestamped before/after photos are the proof of service — the
        agent confirms completion against these, not GPS.
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <PhotoSlot
          jobId={jobId}
          kind="before"
          path={beforePath}
          url={beforeUrl}
          canUpload={canUpload}
          onError={setError}
        />
        <PhotoSlot
          jobId={jobId}
          kind="after"
          path={afterPath}
          url={afterUrl}
          canUpload={canUpload}
          onError={setError}
        />
      </div>
      {error && (
        <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}
    </section>
  );
}
