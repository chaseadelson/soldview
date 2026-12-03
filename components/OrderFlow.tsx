"use client";

/**
 * The guided 5-step order flow (spec §6):
 *   1 Service → 2 Property → 3 Equipment → 4 Installer → 5 Review & book
 *
 * DEMO MODE (live=false): runs on the labelled seed installers passed
 * in by the page and "Confirm booking" explains itself instead of
 * writing anything.
 *
 * LIVE MODE: "Confirm booking" inserts a real row into `jobs`
 * (status 'requested', agent = the signed-in user) plus the first
 * `job_events` timeline entry. When a specific installer is chosen,
 * the job is then advanced to 'awaiting_acceptance' via the
 * advance_job() RPC (migration 20261202000004) — if that migration
 * hasn't been applied yet the job simply stays 'requested' and the
 * installer can still accept it from there. The price is the chosen
 * installer's published rate for the service, or the platform default
 * (lib/config jobPriceDefaults — installer #1's real rates) when the
 * installer hasn't published one.
 */

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { formatCents, platformConfig, type ServiceId } from "@/lib/config";
import type { SeedInstaller } from "@/lib/seed";
import { getBrowserClient } from "@/lib/supabase/client";
import DemoBadge from "./DemoBadge";

const EQUIPMENT = [
  "Vinyl post",
  "Sign panel",
  "Sold rider",
  "Open house rider",
  "Solar light",
  "Lockbox",
] as const;

const STEPS = ["Service", "Property", "Equipment", "Installer", "Review"];

export default function OrderFlow({
  installers,
  live,
}: {
  installers: SeedInstaller[];
  live: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [service, setService] = useState<ServiceId>("installation");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState<string>(platformConfig.coverage.coreTowns[0]);
  const [zip, setZip] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [equipment, setEquipment] = useState<string[]>(["Vinyl post", "Sign panel"]);
  const [installerId, setInstallerId] = useState<string>("open");
  const [submitted, setSubmitted] = useState(false);
  const [createdJobId, setCreatedJobId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const installer = installers.find((i) => i.id === installerId);
  const priceCents = useMemo(() => {
    const published =
      installer?.services.find((s) => s.service === service && !s.note)
        ?.priceCents ?? null;
    return published ?? platformConfig.jobPriceDefaults[service] ?? null;
  }, [installer, service]);
  const priceIsInstallerRate =
    installer?.services.some(
      (s) => s.service === service && !s.note && s.priceCents != null,
    ) ?? false;

  const serviceLabel =
    platformConfig.services.find((s) => s.id === service)?.label ?? service;

  function toggleEquipment(item: string) {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item],
    );
  }

  async function confirmBooking() {
    if (!live) {
      setSubmitted(true);
      return;
    }
    setSubmitError(null);
    if (!address.trim()) {
      setSubmitError("Add the property address (step 2) before booking.");
      return;
    }
    const supabase = getBrowserClient();
    if (!supabase) {
      setSubmitError("Accounts aren't connected right now — try again shortly.");
      return;
    }
    setBusy(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login?next=/order");
        return;
      }

      const composedNotes =
        [
          notes.trim(),
          equipment.length > 0 ? `Equipment: ${equipment.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("\n") || null;

      const { data: job, error } = await supabase
        .from("jobs")
        .insert({
          agent_id: user.id,
          installer_id: installer ? installer.id : null,
          service,
          address: address.trim(),
          city,
          zip: zip.trim() || null,
          scheduled_date: date || null,
          price_cents: priceCents,
          notes: composedNotes,
          status: "requested",
        })
        .select("id")
        .single();
      if (error) throw error;

      // First timeline entry. The hardened job_events policy (migration
      // …00004) allows this: the agent is a party and the actor.
      await supabase.from("job_events").insert({
        job_id: job.id,
        status: "requested",
        note: installer
          ? `Job posted — sent to ${installer.businessName}`
          : "Job posted to the open board",
        actor_id: user.id,
      });

      // Directed job → move it to awaiting_acceptance. Non-fatal if the
      // advance_job RPC isn't live yet (migration …00004 unapplied):
      // the job stays 'requested' and can still be accepted.
      if (installer) {
        await supabase.rpc("advance_job", {
          p_job_id: job.id,
          p_to_status: "awaiting_acceptance",
          p_note: `Sent to ${installer.businessName}`,
        });
      }

      setCreatedJobId(job.id as string);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Booking failed — try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Create an order</h1>
        {!live && <DemoBadge label="Demo flow" />}
      </div>
      <p className="mt-1 text-sm text-navy/70">
        Step {step + 1} of 5 — {STEPS[step]}
      </p>

      {/* Progress */}
      <ol className="mt-5 flex gap-1.5" aria-label="Order progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <div
              className={`h-1.5 rounded-full ${i <= step ? "bg-accent" : "bg-navy/15"}`}
            />
            <span
              className={`mt-1.5 hidden text-xs sm:block ${i === step ? "font-semibold" : "text-navy/50"}`}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5 sm:p-6">
        {step === 0 && (
          <div>
            <h2 className="font-semibold">What service do you need?</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {platformConfig.services.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setService(s.id)}
                  className={`rounded-lg border p-4 text-left ${
                    service === s.id
                      ? "border-accent bg-accent/5 ring-1 ring-accent"
                      : "border-navy/10 hover:border-navy/30"
                  }`}
                >
                  <span className="font-semibold">{s.label}</span>
                  <span className="mt-0.5 block text-sm text-navy/60">
                    {s.blurb}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium" htmlFor="addr">
                Property address
              </label>
              <input
                id="addr"
                className={inputCls}
                placeholder="124 Magnolia Drive"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="city">
                City
              </label>
              <select
                id="city"
                className={inputCls}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {[
                  ...platformConfig.coverage.coreTowns,
                  ...platformConfig.coverage.onRequestTowns,
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="zip">
                ZIP code
              </label>
              <input
                id="zip"
                className={inputCls}
                placeholder="34787"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="date">
                Date needed
              </label>
              <input
                id="date"
                type="date"
                className={inputCls}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium" htmlFor="notes">
                Notes for the installer <span className="text-navy/50">(gate code, placement, …)</span>
              </label>
              <textarea
                id="notes"
                className={inputCls}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="font-semibold">Equipment for this job</h2>
            <p className="mt-1 text-sm text-navy/60">
              Drawn from the installer&apos;s tracked inventory (Soldview
              Inventory) in production — assets get reserved against the job.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {EQUIPMENT.map((item) => {
                const on = equipment.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleEquipment(item)}
                    className={`flex items-center gap-2 rounded-lg border p-3.5 text-left text-sm font-medium ${
                      on
                        ? "border-accent bg-accent/5 ring-1 ring-accent"
                        : "border-navy/10 hover:border-navy/30"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border ${
                        on ? "border-accent bg-accent text-white" : "border-navy/30"
                      }`}
                    >
                      {on && <Check className="h-3.5 w-3.5" />}
                    </span>
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="font-semibold">Choose an installer</h2>
            <p className="mt-1 text-sm text-navy/60">
              Or post to the open board and let available installers claim it.
              (Smart matching from Soldview Intelligence ranks this list in a
              later phase.)
            </p>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => setInstallerId("open")}
                className={`w-full rounded-lg border p-4 text-left ${
                  installerId === "open"
                    ? "border-accent bg-accent/5 ring-1 ring-accent"
                    : "border-navy/10 hover:border-navy/30"
                }`}
              >
                <span className="font-semibold">Open board</span>
                <span className="block text-sm text-navy/60">
                  First available verified installer claims the job.
                </span>
              </button>
              {installers
                .filter((i) => i.coverageTowns.includes(city))
                .map((i) => {
                  const meta = [
                    i.reviewCount > 0
                      ? `${i.rating.toFixed(1)}★ (${i.reviewCount})`
                      : "No reviews yet",
                    i.onTimePct != null ? `${i.onTimePct}% on time` : null,
                    i.responseTime ? `responds ${i.responseTime}` : null,
                    i.availableThisWeek ? "available this week" : "booked out",
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => setInstallerId(i.id)}
                      className={`w-full rounded-lg border p-4 text-left ${
                        installerId === i.id
                          ? "border-accent bg-accent/5 ring-1 ring-accent"
                          : "border-navy/10 hover:border-navy/30"
                      }`}
                    >
                      <span className="font-semibold">{i.businessName}</span>
                      <span className="block text-sm text-navy/60">{meta}</span>
                    </button>
                  );
                })}
              {live &&
                installers.filter((i) => i.coverageTowns.includes(city))
                  .length === 0 && (
                  <p className="rounded-lg bg-cream p-4 text-sm text-navy/60 ring-1 ring-navy/5">
                    No installers cover {city} yet — the open board is the
                    way to go for now.
                  </p>
                )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="font-semibold">Review and book</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {[
                ["Service", serviceLabel],
                ["Property", `${address || "—"}, ${city}${zip ? ` ${zip}` : ""}`],
                ["Date needed", date || "First available"],
                ["Equipment", equipment.join(", ") || "None"],
                ["Installer", installer ? installer.businessName : "Open board"],
                [
                  "Price",
                  priceCents
                    ? `${formatCents(priceCents)} (${priceIsInstallerRate ? "installer rate" : "Soldview standard rate"})`
                    : "Quoted on acceptance",
                ],
                ["Notes", notes || "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-navy/5 pb-2">
                  <dt className="text-navy/60">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {submitted ? (
              live && createdJobId ? (
                <div className="mt-5 rounded-md bg-cream p-4 text-sm ring-1 ring-navy/10">
                  <p>
                    <strong>Job posted.</strong> It&apos;s on the board with
                    its status timeline — the installer gets to work from
                    there.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={`/jobs/${createdJobId}`}
                      className="rounded-md bg-navy px-4 py-2 font-semibold text-white hover:bg-navy-light"
                    >
                      View the job
                    </Link>
                    <Link
                      href="/agent"
                      className="rounded-md border border-navy/15 px-4 py-2 font-semibold"
                    >
                      Back to dashboard
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-md bg-cream p-4 text-sm ring-1 ring-navy/10">
                  <strong>Demo mode:</strong> booking is not wired to a database
                  yet, so nothing was submitted. With Supabase connected, this
                  button creates the job, opens its status timeline, and
                  notifies the installer.
                </p>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={confirmBooking}
                  disabled={busy}
                  className="mt-5 w-full rounded-md bg-accent px-4 py-3 font-semibold text-white hover:bg-accent-dark disabled:opacity-60"
                >
                  {busy ? "Posting…" : "Confirm booking"}
                </button>
                {submitError && (
                  <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
                    {submitError}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Step navigation */}
      <div className="mt-4 flex justify-between">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="inline-flex min-h-12 items-center gap-1 rounded-md border border-navy/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        {step < 4 && (
          <button
            type="button"
            disabled={step === 1 && !address.trim()}
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            className="inline-flex min-h-12 items-center gap-1 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-40"
          >
            Continue <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
