"use client";

/**
 * The guided 5-step order flow (spec §6):
 *   1 Service → 2 Property → 3 Equipment → 4 Installer → 5 Review & book
 *
 * This is the flow SHELL: full step state and a review summary, running on
 * seed data in demo mode. Submitting in demo mode explains itself instead
 * of writing anything. In production, "Confirm booking" inserts a row into
 * `jobs` (status 'requested'/'awaiting_acceptance') plus the first
 * `job_events` timeline entry — that wiring is the next build step.
 */

import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { formatCents, platformConfig, type ServiceId } from "@/lib/config";
import { seedInstallers } from "@/lib/seed";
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

export default function OrderFlow() {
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

  const installer = seedInstallers.find((i) => i.id === installerId);
  const priceCents = useMemo(() => {
    if (!installer) return null;
    return (
      installer.services.find((s) => s.service === service && !s.note)
        ?.priceCents ?? null
    );
  }, [installer, service]);

  const serviceLabel =
    platformConfig.services.find((s) => s.id === service)?.label ?? service;

  function toggleEquipment(item: string) {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item],
    );
  }

  const inputCls =
    "w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Create an order</h1>
        <DemoBadge label="Demo flow" />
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
              {seedInstallers
                .filter((i) => i.coverageTowns.includes(city))
                .map((i) => (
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
                    <span className="block text-sm text-navy/60">
                      {i.rating.toFixed(1)}★ · {i.onTimePct}% on time · responds{" "}
                      {i.responseTime}
                      {i.availableThisWeek ? " · available this week" : " · booked out"}
                    </span>
                  </button>
                ))}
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
                  "Estimated price",
                  priceCents ? `${formatCents(priceCents)} (installer rate)` : "Quoted on acceptance",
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
              <p className="mt-5 rounded-md bg-cream p-4 text-sm ring-1 ring-navy/10">
                <strong>Demo mode:</strong> booking is not wired to a database
                yet, so nothing was submitted. With Supabase connected, this
                button creates the job, opens its status timeline, and
                notifies the installer.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="mt-5 w-full rounded-md bg-accent px-4 py-3 font-semibold text-white hover:bg-accent-dark"
              >
                Confirm booking
              </button>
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
          className="inline-flex items-center gap-1 rounded-md border border-navy/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        {step < 4 && (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            className="inline-flex items-center gap-1 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-light"
          >
            Continue <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
