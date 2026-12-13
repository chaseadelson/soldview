"use client";

/**
 * QR scan at install and pickup (agent experience round 2).
 *
 * The installer scans the code on a post (or types it — the asset's
 * human/QR id, e.g. TS-POST-001). Camera scanning uses BarcodeDetector
 * + getUserMedia where the browser offers them and degrades to manual
 * entry everywhere else. A scan at an install marks the asset
 * installed at the job's address; a scan at a removal/pickup returns
 * it to storage. Every scan writes an asset_movements row. The job
 * PHOTO still completes the job — scanning never touches job state.
 *
 * Lookup runs under the installer's own session, so owner-only RLS
 * means only their own assets can be found or moved.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, PackageCheck, PackageOpen, QrCode, X } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";

interface FoundAsset {
  id: string;
  assetId: string;
  type: string;
  status: string;
}

type ScanMode = "install" | "pickup" | "inventory";

const ASSET_STATUSES = [
  "available",
  "reserved",
  "installed",
  "in_transit",
  "damaged",
  "missing",
  "retired",
] as const;

export default function AssetScanner({
  mode,
  jobId,
  jobAddress,
  refreshMode = "router",
}: {
  mode: ScanMode;
  /** Job context (job page only) — the movement note links the scan
   *  to the job; jobs have no asset FK, so the link lives in the note. */
  jobId?: string;
  jobAddress?: string;
  /** "reload" on the inventory page, whose manager keeps local state. */
  refreshMode?: "router" | "reload";
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [found, setFound] = useState<FoundAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [camNote, setCamNote] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  function stopCamera() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }

  useEffect(() => stopCamera, []);

  async function lookup(raw: string) {
    const supabase = getBrowserClient();
    const value = raw.trim();
    if (!supabase || !value) return;
    setBusy(true);
    setError(null);
    setDone(null);
    setFound(null);
    const { data, error: lookupError } = await supabase
      .from("assets")
      .select("id, asset_id, type, status")
      .eq("asset_id", value)
      .maybeSingle();
    setBusy(false);
    if (lookupError) {
      setError(lookupError.message);
      return;
    }
    if (!data) {
      setError(
        `No asset with code "${value}" in your inventory — check the code, or add the asset first.`,
      );
      return;
    }
    setFound({
      id: data.id as string,
      assetId: data.asset_id as string,
      type: data.type as string,
      status: data.status as string,
    });
  }

  async function startCamera() {
    setCamNote(null);
    const w = window as unknown as {
      BarcodeDetector?: new (opts?: {
        formats?: string[];
      }) => {
        detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
      };
    };
    if (!w.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) {
      setCamNote(
        "Camera scanning isn't available in this browser — type the code on the post instead.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
      // Let the <video> mount before wiring the stream.
      requestAnimationFrame(async () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        video.srcObject = streamRef.current;
        await video.play().catch(() => undefined);
        const detector = new w.BarcodeDetector!({ formats: ["qr_code"] });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const value = codes[0].rawValue;
              stopCamera();
              setCode(value);
              void lookup(value);
              return;
            }
          } catch {
            // A failed frame is fine — keep watching.
          }
          rafRef.current = requestAnimationFrame(() => void tick());
        };
        void tick();
      });
    } catch {
      setCamNote(
        "Camera access was blocked — type the code on the post instead.",
      );
    }
  }

  async function applyScan(toStatus: "installed" | "available") {
    const supabase = getBrowserClient();
    if (!supabase || !found) return;
    setBusy(true);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("You're signed out — sign back in to record the scan.");
      return;
    }
    const jobTag = jobId ? ` · job #${jobId.slice(0, 8)}` : "";
    // Installed → the asset now "lives" at the job address; back in
    // storage → clear the on-site location.
    const update: Record<string, unknown> = {
      status: toStatus,
      storage_location: toStatus === "installed" ? (jobAddress ?? null) : null,
    };

    const { error: updateError } = await supabase
      .from("assets")
      .update(update)
      .eq("id", found.id);
    if (updateError) {
      setBusy(false);
      setError(updateError.message);
      return;
    }
    const { error: moveError } = await supabase
      .from("asset_movements")
      .insert({
        asset_id: found.id,
        from_status: ASSET_STATUSES.includes(
          found.status as (typeof ASSET_STATUSES)[number],
        )
          ? found.status
          : null,
        to_status: toStatus,
        location:
          toStatus === "installed" ? (jobAddress ?? null) : "Storage",
        note:
          toStatus === "installed"
            ? `Scanned at install${jobTag}`
            : `Scanned at pickup — returned to storage${jobTag}`,
        actor_id: user.id,
      });
    setBusy(false);
    if (moveError) {
      setError(
        `Status updated, but the movement record failed: ${moveError.message}`,
      );
      return;
    }
    setFound({ ...found, status: toStatus });
    setDone(
      toStatus === "installed"
        ? `${found.type} ${found.assetId} is now marked installed${jobAddress ? ` at ${jobAddress}` : ""}.`
        : `${found.type} ${found.assetId} is back in storage.`,
    );
    if (refreshMode === "reload") {
      window.setTimeout(() => window.location.reload(), 900);
    } else {
      router.refresh();
    }
  }

  const heading =
    mode === "install"
      ? "Scan the post you're installing"
      : mode === "pickup"
        ? "Scan the post you're picking up"
        : "Scan an asset";

  return (
    <section
      aria-label="Scan asset QR code"
      className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-forest/5"
    >
      <h3 className="flex items-center gap-2 font-bold">
        <QrCode className="h-5 w-5 text-accent" aria-hidden />
        {heading}
      </h3>
      <p className="mt-1 text-sm text-forest/60">
        The code on the post (e.g. TS-POST-001) — scanning links the
        asset to this stop. The photo still completes the job.
      </p>

      <div className="mt-3 flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void lookup(code);
            }
          }}
          placeholder="Asset code"
          autoCapitalize="characters"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-forest/15 px-3 py-2 text-sm uppercase outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        />
        <button
          type="button"
          disabled={busy || !code.trim()}
          onClick={() => void lookup(code)}
          className="min-h-11 shrink-0 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
        >
          {busy ? "…" : "Find"}
        </button>
        {!scanning ? (
          <button
            type="button"
            onClick={() => void startCamera()}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-forest/15 px-3.5 py-2.5 text-sm font-semibold hover:bg-cream"
          >
            <Camera className="h-4 w-4" aria-hidden /> Camera
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-forest/15 px-3.5 py-2.5 text-sm font-semibold hover:bg-cream"
          >
            <X className="h-4 w-4" aria-hidden /> Stop
          </button>
        )}
      </div>

      {scanning && (
        <video
          ref={videoRef}
          playsInline
          muted
          className="mt-3 aspect-[4/3] w-full rounded-xl bg-forest object-cover"
        />
      )}
      {camNote && <p className="mt-2 text-sm text-forest/60">{camNote}</p>}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}

      {found && (
        <div className="mt-4 rounded-xl bg-cream px-4 py-3 ring-1 ring-forest/5">
          <p className="text-sm">
            <span className="font-bold">
              {found.type} · {found.assetId}
            </span>{" "}
            <span className="text-forest/60">
              — currently {found.status.replace("_", " ")}
            </span>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(mode === "install" || mode === "inventory") &&
              (found.status === "installed" ? (
                <p className="text-sm font-medium text-emerald-700">
                  Already marked installed.
                </p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyScan("installed")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-deep disabled:opacity-50"
                >
                  <PackageCheck className="h-4 w-4" aria-hidden />
                  {busy ? "Recording…" : "Mark installed here"}
                </button>
              ))}
            {(mode === "pickup" || mode === "inventory") &&
              (found.status === "available" ? (
                <p className="text-sm font-medium text-emerald-700">
                  Already back in storage.
                </p>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyScan("available")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
                >
                  <PackageOpen className="h-4 w-4" aria-hidden />
                  {busy ? "Recording…" : "Return to storage"}
                </button>
              ))}
          </div>
          {done && (
            <p className="mt-2 text-sm font-medium text-emerald-700">{done}</p>
          )}
        </div>
      )}
    </section>
  );
}
