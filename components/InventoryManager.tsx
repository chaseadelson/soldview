"use client";

/**
 * Inventory manager for /installer/inventory.
 *
 * The installer's own assets (assets table, RLS owner-only): add an
 * asset (label/QR id + type), change its status across the 7 asset
 * states, retire it. Every status change also writes an
 * asset_movements row, so the movement history the schema promises
 * actually accumulates. In demo mode the controls render disabled
 * over the seed assets.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus } from "lucide-react";
import { platformConfig } from "@/lib/config";
import type { InstallerAsset } from "@/lib/data";
import { getBrowserClient } from "@/lib/supabase/client";

const TYPE_SUGGESTIONS = [
  "Vinyl post",
  "Sign panel",
  "Rider",
  "Lockbox",
  "Metal frame",
  "Stake",
];

const statusText = (s: string) =>
  s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function generatedId(type: string): string {
  const prefix =
    type.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "ASSET";
  return `SV-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function InventoryManager({
  initialAssets,
  demo,
}: {
  initialAssets: InstallerAsset[];
  demo: boolean;
}) {
  const router = useRouter();
  const [assets, setAssets] = useState(initialAssets);
  const [label, setLabel] = useState("");
  const [type, setType] = useState("");
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase || demo) return;
    const assetType = type.trim();
    if (!assetType) {
      setError("Give the asset a type (e.g. Vinyl post).");
      return;
    }
    setBusy("add");
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(null);
      setError("You are signed out — log in again to add assets.");
      return;
    }
    const assetId = label.trim() || generatedId(assetType);
    const { data, error: insertError } = await supabase
      .from("assets")
      .insert({
        asset_id: assetId,
        type: assetType,
        status: "available",
        owner_id: user.id,
        storage_location: location.trim() || null,
      })
      .select("id, asset_id, type, status, storage_location, condition")
      .single();
    if (insertError || !data) {
      setBusy(null);
      setError(
        insertError?.message.includes("duplicate")
          ? `An asset with the label “${assetId}” already exists — pick another label.`
          : (insertError?.message ?? "Could not add the asset."),
      );
      return;
    }
    const row = data as {
      id: string;
      asset_id: string;
      type: string;
      status: string;
      storage_location: string | null;
      condition: string | null;
    };
    await supabase.from("asset_movements").insert({
      asset_id: row.id,
      from_status: null,
      to_status: "available",
      location: row.storage_location,
      note: "Asset added",
      actor_id: user.id,
    });
    setAssets((prev) =>
      [
        ...prev,
        {
          id: row.id,
          assetId: row.asset_id,
          type: row.type,
          status: row.status,
          storageLocation: row.storage_location,
          condition: row.condition,
        },
      ].sort((a, b) => a.assetId.localeCompare(b.assetId)),
    );
    setLabel("");
    setType("");
    setLocation("");
    setBusy(null);
    router.refresh();
  }

  async function changeStatus(asset: InstallerAsset, toStatus: string) {
    const supabase = getBrowserClient();
    if (!supabase || demo || toStatus === asset.status) return;
    setBusy(asset.id);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error: updateError } = await supabase
      .from("assets")
      .update({ status: toStatus })
      .eq("id", asset.id);
    if (updateError) {
      setBusy(null);
      setError(updateError.message);
      return;
    }
    await supabase.from("asset_movements").insert({
      asset_id: asset.id,
      from_status: asset.status,
      to_status: toStatus,
      actor_id: user?.id ?? null,
    });
    setAssets((prev) =>
      prev.map((a) => (a.id === asset.id ? { ...a, status: toStatus } : a)),
    );
    setBusy(null);
    router.refresh();
  }

  return (
    <div>
      {!demo && (
        <form
          onSubmit={addAsset}
          className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-forest/5"
        >
          <h2 className="flex items-center gap-2 font-bold">
            <PackagePlus className="h-5 w-5 text-accent" aria-hidden /> Add an
            asset
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium">
              Type
              <input
                value={type}
                onChange={(e) => setType(e.target.value)}
                list="asset-type-suggestions"
                placeholder="Vinyl post"
                className="mt-1 min-h-12 w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
              <datalist id="asset-type-suggestions">
                {TYPE_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </label>
            <label className="block text-sm font-medium">
              Label / QR id{" "}
              <span className="font-normal text-forest/50">(optional)</span>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Auto-generated if blank"
                className="mt-1 min-h-12 w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
            </label>
            <label className="block text-sm font-medium">
              Stored at{" "}
              <span className="font-normal text-forest/50">(optional)</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Winter Garden storage"
                className="mt-1 min-h-12 w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy === "add"}
            className="mt-4 min-h-12 w-full rounded-md bg-accent px-4 py-3 font-semibold text-white hover:bg-accent-dark disabled:opacity-60 sm:w-auto"
          >
            {busy === "add" ? "Adding…" : "Add asset"}
          </button>
        </form>
      )}

      {error && (
        <p className="mt-4 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
          {error}
        </p>
      )}

      {assets.length === 0 ? (
        <p className="mt-6 rounded-xl bg-card p-6 text-sm text-forest/70 ring-1 ring-forest/5">
          No assets tracked yet — add your first post or panel above and
          it will follow you from job to job.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-forest/5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    <span className="font-mono">{asset.assetId}</span> ·{" "}
                    {asset.type}
                  </p>
                  <p className="text-sm text-forest/60">
                    {statusText(asset.status)}
                    {asset.storageLocation
                      ? ` · ${asset.storageLocation}`
                      : ""}
                    {asset.condition ? ` · ${asset.condition}` : ""}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor={`status-${asset.id}`}>
                  Status for {asset.assetId}
                </label>
                <select
                  id={`status-${asset.id}`}
                  value={asset.status}
                  disabled={demo || busy === asset.id}
                  onChange={(e) => void changeStatus(asset, e.target.value)}
                  className="min-h-12 flex-1 rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm font-medium outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:opacity-60"
                >
                  {platformConfig.assetStatuses.map((s) => (
                    <option key={s} value={s}>
                      {statusText(s)}
                    </option>
                  ))}
                </select>
                {asset.status !== "retired" && (
                  <button
                    type="button"
                    disabled={demo || busy === asset.id}
                    onClick={() => void changeStatus(asset, "retired")}
                    className="min-h-12 rounded-md border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    Retire
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
