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
 *
 * TWO DRAFT SOURCES pre-fill the same state (2026-12-06):
 *  - "Book in one sentence": parseQuickOrder (lib/quickOrder.ts) turns
 *    one typed/dictated sentence into a draft. Whatever the sentence
 *    didn't say, the form asks for — it never guesses and never books.
 *  - One-tap removal: /order?removalOf=<job id> arrives with the
 *    completed install's property, equipment and notes copied in
 *    (service flipped to removal, same installer by default). The new
 *    job's first timeline entry links back to the original job.
 *  - Add a rider: /order?riderOf=<job id> — the same copy-over with
 *    the service flipped to riders (Signs currently out, round 2).
 *
 * INSTALL + REMOVAL BUNDLE (2026-12-06, lib/bundle.ts): when the
 * chosen installer offers a bundle, an installation booking presents
 * "Install only" vs "Install + Removal bundle" on the review step;
 * the bundle price replaces the install price and the creation entry
 * carries the bundle marker. A removal drafted from a bundled install
 * whose included removal is still unused arrives bundleCovered and
 * books at $0.
 *
 * INSTALLER SUGGESTIONS (v2.9, Chase 2026-12-12): the browsable
 * marketplace directory is retired — step 4 IS the installer surface
 * now, and it only ever renders inside this agent-only flow. Two
 * sections, both filtered to installers covering the chosen city:
 *  - "Your installers": the agent's own booking history (the
 *    `history` prop, from lib/data.ts getAgentInstallerHistory),
 *    most-booked first, each card saying how many times they've
 *    booked them. Renders only when history exists.
 *  - "Recommended for this address": everyone else covering the
 *    city, ordered by rating then completed jobs, each card carrying
 *    a "why they fit" line built only from real fields (coverage,
 *    completed jobs, rating, response/on-time stats, bundle price
 *    via lib/bundle.ts — the same honesty rules as
 *    lib/addressCheck.ts).
 * Plus the open-board option ("First available — no preference"),
 * which keeps the job unassigned exactly as before. When nobody
 * covers the city, the step says so plainly.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Mic, Send, Sparkles } from "lucide-react";
import SignIllustration from "@/components/SignIllustration";
import OrderDraft, {
  type SuggestedInstaller,
} from "@/components/screens/OrderDraft";
import {
  BUNDLE_REDEMPTION_NOTE,
  bundleCreationNote,
  resolveBundlePriceCents,
} from "@/lib/bundle";
import { formatCents, platformConfig, type ServiceId } from "@/lib/config";
import {
  ORDER_EQUIPMENT,
  parseQuickOrder,
  type QuickOrderDraft,
} from "@/lib/quickOrder";
import type { SeedInstaller } from "@/lib/seed";
import { getBrowserClient } from "@/lib/supabase/client";
import DemoBadge from "./DemoBadge";

/** Pre-fill for the flow — a removal copied from a completed install. */
export interface OrderFlowInitial {
  service?: ServiceId;
  address?: string;
  city?: string;
  zip?: string;
  date?: string;
  notes?: string;
  equipment?: string[];
  installerId?: string;
  /** Source job this draft was copied from (one-tap removal / rider). */
  sourceJobId?: string;
  /** Human label for the source, e.g. "the install at 124 Magnolia Drive". */
  sourceJobLabel?: string;
  /** Which follow-on this draft is — drives the banner + link-back note. */
  sourceKind?: "removal" | "rider";
  /** Removal draft from a bundled install whose included removal is
   *  still unused — the removal books at $0 (bundle redemption). */
  bundleCovered?: boolean;
  /** Removal draft from a bundled install whose included removal was
   *  already booked — prices at the normal removal rate. */
  bundleUsed?: boolean;
}

/** One row of the agent's booking history for step 4's
 *  "Your installers" section (live mode only; empty in demo mode). */
export interface OrderHistoryEntry {
  installer: SeedInstaller;
  bookings: number;
}

const STEPS = ["Service", "Property", "Equipment", "Installer", "Review"];

// ── Dictation (Web Speech API, where the browser offers it) ────────────────

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function speechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Tappable answers to the draft review's placement question. The
 *  parser's canonical labels (lib/quickOrder.ts) match these, so a
 *  placement found in the sentence arrives preselected. */
const PLACEMENT_OPTIONS = [
  "Mulch bed",
  "Front yard",
  "Near the curb",
  "By the driveway",
];

export default function OrderFlow({
  installers,
  live,
  initial,
  history = [],
  initialQuickText,
}: {
  installers: SeedInstaller[];
  live: boolean;
  initial?: OrderFlowInitial;
  history?: OrderHistoryEntry[];
  /** A one-sentence booking carried in from the agent home
   *  (/order?q=…): pre-fills the sentence box and drafts from it on
   *  mount, exactly as if it had been typed here. */
  initialQuickText?: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [service, setService] = useState<ServiceId>(
    initial?.service ?? "installation",
  );
  const [address, setAddress] = useState(initial?.address ?? "");
  const [city, setCity] = useState<string>(
    initial?.city ?? platformConfig.coverage.coreTowns[0],
  );
  const [zip, setZip] = useState(initial?.zip ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [equipment, setEquipment] = useState<string[]>(
    initial?.equipment ?? ["Vinyl post", "Sign panel"],
  );
  const [installerId, setInstallerId] = useState<string>(
    initial?.installerId ?? "open",
  );
  const [takeBundle, setTakeBundle] = useState(false);
  const [quickText, setQuickText] = useState(initialQuickText ?? "");
  const [quickDraft, setQuickDraft] = useState<QuickOrderDraft | null>(null);
  /** A complete one-sentence draft (nothing missing) reviews on the
   *  OrderDraft screen instead of the stepper — that screen IS the
   *  review for the sentence path; Book runs the same confirmBooking
   *  below, Edit drops back into this form with the draft loaded. */
  const [draftReview, setDraftReview] = useState(false);
  /** The draft review's placement question: true while "Other" is the
   *  picked answer (its free text lives in `notes`, like any
   *  placement). Tracked separately so the input stays open even
   *  while its text is still empty. */
  const [placementOtherOpen, setPlacementOtherOpen] = useState(false);
  const [canDictate, setCanDictate] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    setCanDictate(speechRecognitionCtor() !== null);
  }, []);

  // A sentence carried in from the agent home drafts itself on
  // arrival — same parser, same walk to the missing fields.
  const autoDraftedRef = useRef(false);
  useEffect(() => {
    if (initialQuickText && !autoDraftedRef.current) {
      autoDraftedRef.current = true;
      applyQuickDraft(initialQuickText);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuickText]);
  const [submitted, setSubmitted] = useState(false);
  const [createdJobId, setCreatedJobId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const installer = installers.find((i) => i.id === installerId);
  /** The single-service price: the installer's published rate, or the
   *  platform default when they haven't published one. */
  const basePriceCents = useMemo(() => {
    const published =
      installer?.services.find((s) => s.service === service && !s.note)
        ?.priceCents ?? null;
    return published ?? platformConfig.jobPriceDefaults[service] ?? null;
  }, [installer, service]);
  /** Bundle price offered by the chosen installer (installations
   *  only) — null when no bundle is on the table. */
  const bundlePriceCents = useMemo(
    () =>
      service === "installation" && installer
        ? resolveBundlePriceCents(installer)
        : null,
    [installer, service],
  );
  const bundleApplies = takeBundle && bundlePriceCents != null;
  /**
   * This removal draft redeems a bundle's included removal: $0 —
   * but only while the removal stays with the installer who sold
   * the bundle (the draft's default). Sending it to a different
   * installer or the open board prices it at the removal rate.
   */
  const bundleCovered =
    initial?.sourceKind === "removal" &&
    (initial?.bundleCovered ?? false) &&
    initial?.installerId !== undefined &&
    initial.installerId !== "open" &&
    installerId === initial.installerId;
  const priceCents = bundleCovered
    ? 0
    : bundleApplies
      ? bundlePriceCents
      : basePriceCents;
  const priceIsInstallerRate =
    installer?.services.some(
      (s) => s.service === service && !s.note && s.priceCents != null,
    ) ?? false;

  const serviceLabel =
    platformConfig.services.find((s) => s.id === service)?.label ?? service;

  // ── Step 4 suggestions (v2.9) ─────────────────────────────────────
  // Both sections only ever offer installers covering the chosen
  // city — coverage is never implied for anyone else. "Your
  // installers" keeps the history order (most-booked, then most
  // recent — set server-side); "Recommended" is everyone else who
  // covers the city, best rating first, then most jobs completed.
  const yourInstallers = history.filter((h) =>
    h.installer.coverageTowns.includes(city),
  );
  const yourInstallerIds = new Set(yourInstallers.map((h) => h.installer.id));
  const recommendedInstallers = installers
    .filter(
      (i) => i.coverageTowns.includes(city) && !yourInstallerIds.has(i.id),
    )
    .sort((a, b) => b.rating - a.rating || b.jobsCompleted - a.jobsCompleted);
  const coveringCount = yourInstallers.length + recommendedInstallers.length;

  /** The "why they fit" line — real fields only, nothing invented. */
  function whyFitLine(i: SeedInstaller): string {
    const bundleCents =
      service === "installation" ? resolveBundlePriceCents(i) : null;
    return [
      `Covers ${city}`,
      i.jobsCompleted > 0
        ? `${i.jobsCompleted} job${i.jobsCompleted === 1 ? "" : "s"} completed`
        : null,
      i.reviewCount > 0
        ? `${i.rating.toFixed(1)}★ (${i.reviewCount} review${i.reviewCount === 1 ? "" : "s"})`
        : "No reviews yet",
      i.onTimePct != null ? `${i.onTimePct}% on time` : null,
      i.responseTime ? `responds ${i.responseTime}` : null,
      i.availableThisWeek ? "available this week" : "booked out",
      bundleCents != null
        ? `bundle ${formatCents(bundleCents)} incl. removal`
        : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  function installerButton(i: SeedInstaller, bookedLine?: string) {
    return (
      <button
        key={i.id}
        type="button"
        onClick={() => setInstallerId(i.id)}
        className={`w-full rounded-lg border p-4 text-left ${
          installerId === i.id
            ? "border-accent bg-accent/5 ring-1 ring-accent"
            : "border-forest/10 hover:border-forest/30"
        }`}
      >
        <span className="font-semibold">{i.businessName}</span>
        {bookedLine && (
          <span className="block text-sm font-medium text-accent-dark">
            {bookedLine}
          </span>
        )}
        <span className="block text-sm text-forest/60">{whyFitLine(i)}</span>
      </button>
    );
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

  /**
   * The installer a one-sentence draft suggests (step 4's logic,
   * applied at draft time): the agent's own installers who cover the
   * town first — history arrives most-booked first — then the best
   * recommended listing covering it. Null = nobody covers it, and the
   * draft books to the open board.
   */
  function suggestForDraft(
    draftCity: string,
  ): { installer: SeedInstaller; subtitle: string; tag?: string } | null {
    const yours = history.filter((h) =>
      h.installer.coverageTowns.includes(draftCity),
    );
    if (yours.length > 0) {
      const top = yours[0];
      return {
        installer: top.installer,
        subtitle: `Your regular · ${top.bookings} job${top.bookings === 1 ? "" : "s"} together`,
        tag: top.installer.availableThisWeek
          ? "Available this week"
          : undefined,
      };
    }
    const recommended = [...installers]
      .filter((i) => i.coverageTowns.includes(draftCity))
      .sort((a, b) => b.rating - a.rating || b.jobsCompleted - a.jobsCompleted);
    const top = recommended[0];
    if (!top) return null;
    return {
      installer: top,
      subtitle: [
        `Covers ${draftCity}`,
        top.jobsCompleted > 0
          ? `${top.jobsCompleted} job${top.jobsCompleted === 1 ? "" : "s"} done`
          : "New on Soldview",
      ].join(" · "),
      tag: top.availableThisWeek ? "Available this week" : undefined,
    };
  }

  /** The OrderDraft screen's installer row for the current pick. */
  function draftInstallerDisplay(): SuggestedInstaller | undefined {
    if (!installer) return undefined;
    const hist = history.find((h) => h.installer.id === installer.id);
    return {
      name: installer.businessName,
      initials: initialsOf(installer.businessName),
      subtitle: hist
        ? `Your regular · ${hist.bookings} job${hist.bookings === 1 ? "" : "s"} together`
        : whyFitLine(installer),
      tag: installer.availableThisWeek ? "Available this week" : undefined,
    };
  }

  function toggleEquipment(item: string) {
    setEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item],
    );
  }

  /**
   * "Book in one sentence": parse the sentence into the same form
   * state, then walk the agent to whatever the sentence didn't say —
   * the property step when the address is missing (Continue stays
   * disabled there until it's typed), the service step when no
   * service was spotted, otherwise straight to Review. Nothing is
   * booked from here; Confirm on the review step is the only submit.
   */
  function applyQuickDraft(text: string = quickText) {
    const draft = parseQuickOrder(text);
    setQuickDraft(draft);
    if (draft.service) setService(draft.service);
    if (draft.scheduledDate) setDate(draft.scheduledDate);
    if (draft.address) setAddress(draft.address);
    if (draft.city) setCity(draft.city);
    if (draft.zip) setZip(draft.zip);
    if (draft.equipment.length > 0) setEquipment(draft.equipment);
    // Placement is the draft review's own question, answered through
    // the notes field: seed it with exactly what this sentence named
    // ("" when it named nothing), so a re-draft never inherits a
    // previous sentence's answer.
    setNotes(draft.placementNotes);
    setPlacementOtherOpen(false);
    if (draft.missing.length === 0) {
      // Complete draft → the OrderDraft screen is the review. Suggest
      // an installer now (same logic as step 4) so Book books the
      // job the screen shows; Edit lets the agent change any of it.
      const suggestion = suggestForDraft(draft.city ?? city);
      setInstallerId(suggestion ? suggestion.installer.id : "open");
      setDraftReview(true);
      setStep(4);
    } else if (draft.missing.includes("address")) {
      setDraftReview(false);
      setStep(1);
    } else if (draft.missing.includes("service")) {
      setDraftReview(false);
      setStep(0);
    } else {
      setDraftReview(false);
      setStep(4);
    }
  }

  function toggleDictation() {
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) {
        setQuickText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function confirmBooking() {
    if (!live) {
      setDraftReview(false);
      setSubmitted(true);
      return;
    }
    setSubmitError(null);
    if (!address.trim()) {
      setDraftReview(false);
      setStep(4);
      setSubmitError("Add the property address (step 2) before booking.");
      return;
    }
    const supabase = getBrowserClient();
    if (!supabase) {
      setDraftReview(false);
      setStep(4);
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
      // …00004) allows this: the agent is a party and the actor. A
      // one-tap removal draft links back to its source install here;
      // a bundled install records its entitlement here too (the
      // bundle marker — lib/bundle.ts), and a bundle-covered removal
      // records its redemption.
      const postedNote = installer
        ? `Job posted — sent to ${installer.businessName}`
        : "Job posted to the open board";
      let creationNote = initial?.sourceJobId
        ? `${postedNote}. ${initial.sourceKind === "rider" ? "Rider" : "Removal"} requested from job #${initial.sourceJobId.slice(0, 8)}`
        : postedNote;
      if (bundleCovered) {
        creationNote = `${creationNote} ${BUNDLE_REDEMPTION_NOTE}`;
      } else if (bundleApplies && bundlePriceCents != null) {
        creationNote = `${postedNote}. ${bundleCreationNote(bundlePriceCents)}`;
      }
      await supabase.from("job_events").insert({
        job_id: job.id,
        status: "requested",
        note: creationNote,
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
      setDraftReview(false);
      setSubmitted(true);
    } catch (err) {
      // Back to the form's review step, where the error banner lives.
      setDraftReview(false);
      setStep(4);
      setSubmitError(
        err instanceof Error ? err.message : "Booking failed — try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

  // ── Booking start (v3.0, from the owner's mockups) ──────────────
  // The "What do you need?" hero: sign illustration, three service
  // chips that preselect the service below, the one-sentence input
  // with a round send button, and a "Use short form" scroll link.
  // It is the booking START — it hands everything to the existing
  // flow state (setService / applyQuickDraft) and steps aside once
  // the agent moves past step 1 or a pre-filled draft is open.
  const showHero = step === 0 && !submitted && !initial?.sourceJobId;
  function scrollToForm() {
    document
      .getElementById("order-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const heroChips: { id: ServiceId; label: string }[] = [
    { id: "installation", label: "Install" },
    { id: "removal", label: "Removal" },
    { id: "riders", label: "Rider" },
  ];

  // ── One-sentence draft review (the OrderDraft screen) ──────────
  // A complete sentence draft reviews here instead of in the stepper:
  // the sentence, the parsed fields, the suggested installer, the
  // real price. Book runs confirmBooking — the only submit path in
  // the app; Edit drops back into the form with the draft loaded.
  if (draftReview && quickDraft && !submitted) {
    // Placement is asked, not shown: the answer rides in `notes`
    // (the same field placement has always used — it composes into
    // the job's notes at booking). A canonical label preselects its
    // chip; any other text is an "Other" answer; empty is unanswered
    // and never blocks booking.
    const notesValue = notes.trim();
    const placementSelected = PLACEMENT_OPTIONS.includes(notesValue)
      ? notesValue
      : notesValue !== "" || placementOtherOpen
        ? "Other"
        : "";
    const draftFields = [
      { label: "Service", value: serviceLabel },
      { label: "Property", value: `${address}, ${city}` },
      {
        label: "Date",
        value: quickDraft.scheduledDateLabel ?? "First available",
      },
      ...(equipment.length > 0
        ? [{ label: "Equipment", value: equipment.join(" + ") }]
        : []),
    ];
    return (
      <OrderDraft
        sentence={quickText}
        fields={draftFields}
        placement={{
          options: PLACEMENT_OPTIONS,
          selected: placementSelected,
          otherText: placementSelected === "Other" ? notes : "",
          onSelect: (option: string) => {
            if (option === "Other") {
              setPlacementOtherOpen(true);
              // Coming from a chip, start the free text empty; an
              // existing non-chip answer is already the Other text.
              if (PLACEMENT_OPTIONS.includes(notesValue)) setNotes("");
            } else {
              setPlacementOtherOpen(false);
              setNotes(option);
            }
          },
          onOtherTextChange: (text: string) => setNotes(text),
        }}
        installer={draftInstallerDisplay()}
        price={
          priceCents != null ? formatCents(priceCents) : "Quoted on acceptance"
        }
        priceNote={
          bundleCovered
            ? "$0 — covered by the install bundle"
            : service === "installation" && bundlePriceCents != null
              ? `No per-job fee · or the ${formatCents(bundlePriceCents)} bundle incl. removal — Edit to choose`
              : "No per-job fee"
        }
        backHref="/agent"
        onEdit={() => {
          setDraftReview(false);
          setStep(4);
        }}
        onBook={() => {
          void confirmBooking();
        }}
        booking={busy}
      />
    );
  }

  return (
    <div>
      {showHero && (
        <div className="pb-2 pt-1 text-center">
          <div className="flex justify-center">
            <SignIllustration className="h-40 w-40" />
          </div>
          <h1 className="mt-1 font-display text-[2.15rem] font-semibold leading-tight tracking-tight">
            What do you need?
          </h1>
          {!live && (
            <div className="mt-2 flex justify-center">
              <DemoBadge label="Demo flow" />
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {heroChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setService(chip.id);
                  scrollToForm();
                }}
                className={`min-h-12 rounded-full px-6 py-3 text-[15px] font-semibold transition active:scale-[0.98] ${
                  service === chip.id
                    ? "bg-forest text-white shadow-sm"
                    : "bg-card text-forest ring-1 ring-line hover:ring-accent"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="mx-auto mt-6 flex max-w-xl items-end gap-2 rounded-[20px] bg-card p-2.5 text-left shadow-sm ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
            <textarea
              rows={2}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Install at 123 Palm Ave Friday in the mulch bed"
              aria-label="Describe the job in one sentence"
              className="min-w-0 flex-1 resize-none bg-transparent px-2.5 py-1.5 text-[15px] text-forest outline-none placeholder:text-forest/40"
            />
            {canDictate && (
              <button
                type="button"
                onClick={toggleDictation}
                aria-label={listening ? "Stop dictating" : "Dictate the job"}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 transition ${
                  listening
                    ? "bg-accent text-white ring-accent"
                    : "text-forest/60 ring-line hover:text-forest"
                }`}
              >
                <Mic className="h-5 w-5" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={() => applyQuickDraft()}
              disabled={!quickText.trim()}
              aria-label="Draft my order from the sentence"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-white shadow-sm transition hover:bg-forest-deep active:scale-[0.96] disabled:opacity-40"
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={scrollToForm}
            className="mt-4 text-sm font-semibold text-accent-dark underline underline-offset-4 hover:text-forest"
          >
            Use short form
          </button>
        </div>
      )}
      {!showHero && (
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-[1.8rem] font-semibold">
            Create an order
          </h1>
          {!live && <DemoBadge label="Demo flow" />}
        </div>
      )}
      <p className="mt-1 text-sm text-forest/70">
        Step {step + 1} of 5 — {STEPS[step]}
      </p>

      {/* Progress */}
      <ol className="mt-5 flex gap-1.5" aria-label="Order progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <div
              className={`h-1.5 rounded-full ${i <= step ? "bg-accent" : "bg-forest/15"}`}
            />
            <span
              className={`mt-1.5 hidden text-xs sm:block ${i === step ? "font-semibold" : "text-forest/50"}`}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      {initial?.sourceJobId && !submitted && (
        <div className="mt-5 rounded-xl bg-cream p-4 text-sm leading-relaxed ring-1 ring-forest/10">
          {initial.sourceKind === "rider" ? (
            <>
              <strong>Rider draft</strong> — copied from{" "}
              {initial.sourceJobLabel ?? "the completed install"}: same
              property and sign, priced at the rider rate. Review each
              step — you can send it to a different installer, or the
              open board, in step 4.
            </>
          ) : bundleCovered ? (
            <>
              <strong>Removal draft — covered by the bundle.</strong>{" "}
              Copied from {initial.sourceJobLabel ?? "the completed install"}:
              same property, sign and placement notes. This install was
              booked as an install + removal bundle, so this removal is
              included — <strong>$0</strong> while it stays with the same
              installer (step 4). Review each step before it books.
            </>
          ) : (
            <>
              <strong>Removal draft</strong> — copied from{" "}
              {initial.sourceJobLabel ?? "the completed install"}: same
              property, sign and placement notes, priced at the removal
              rate.
              {initial.bundleUsed && (
                <>
                  {" "}
                  This install&apos;s bundle removal was already booked,
                  so this one prices at the standard removal rate.
                </>
              )}{" "}
              Review each step — you can send it to a different
              installer, or the open board, in step 4.
            </>
          )}
        </div>
      )}

      {quickDraft && !submitted && (
        <div className="mt-5 rounded-xl bg-cream p-4 text-sm leading-relaxed ring-1 ring-forest/10">
          <strong>Drafted from your sentence:</strong>{" "}
          {[
            quickDraft.service
              ? (platformConfig.services.find(
                  (s) => s.id === quickDraft.service,
                )?.label ?? quickDraft.service)
              : "No service spotted",
            quickDraft.scheduledDateLabel ?? "First available",
            quickDraft.equipment.length > 0
              ? quickDraft.equipment.join(" + ")
              : null,
            quickDraft.address
              ? `${quickDraft.address}${quickDraft.city ? `, ${quickDraft.city}` : ""}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          {quickDraft.missing.length > 0 && (
            <>
              {" "}
              <strong>Still needed:</strong>{" "}
              {quickDraft.missing
                .map((m) =>
                  m === "address"
                    ? "the property address"
                    : "which service you need",
                )
                .join(" and ")}
              .
            </>
          )}{" "}
          Nothing is booked until you confirm on the review step.
        </div>
      )}

      <div
        id="order-form"
        className="mt-6 scroll-mt-24 rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line sm:p-6"
      >
        {step === 0 && (
          <div>
            {/* The in-form sentence panel survives only for pre-filled
                drafts (removal / rider), where the v3.0 hero steps
                aside — everywhere else the hero IS the sentence box,
                so the two never stack. */}
            {initial?.sourceJobId && (
            <div className="mb-6 rounded-2xl border border-accent/30 bg-accent/5 p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-accent" aria-hidden />
                Book in one sentence
              </h3>
              <p className="mt-1 text-sm text-forest/60">
                Say the job the way you&apos;d say it at the listing —
                we&apos;ll draft the order and ask about anything
                that&apos;s missing. You review and edit before anything
                is booked.
              </p>
              <textarea
                className={`${inputCls} mt-3`}
                rows={2}
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="Install my brokerage sign Friday. The HOA only allows posts inside the front mulch bed."
                aria-label="Describe the job in one sentence"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyQuickDraft()}
                  disabled={!quickText.trim()}
                  className="rounded-md bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-40"
                >
                  Draft my order
                </button>
                {canDictate && (
                  <button
                    type="button"
                    onClick={toggleDictation}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-sm font-semibold ${
                      listening
                        ? "border-accent bg-accent text-white"
                        : "border-forest/15"
                    }`}
                  >
                    <Mic className="h-4 w-4" aria-hidden />
                    {listening ? "Listening… tap to stop" : "Dictate"}
                  </button>
                )}
              </div>
            </div>
            )}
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
                      : "border-forest/10 hover:border-forest/30"
                  }`}
                >
                  <span className="font-semibold">{s.label}</span>
                  <span className="mt-0.5 block text-sm text-forest/60">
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
                Notes for the installer <span className="text-forest/50">(gate code, placement, …)</span>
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
            <p className="mt-1 text-sm text-forest/60">
              Drawn from the installer&apos;s tracked inventory (Soldview
              Inventory) in production — assets get reserved against the job.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ORDER_EQUIPMENT.map((item) => {
                const on = equipment.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleEquipment(item)}
                    className={`flex items-center gap-2 rounded-lg border p-3.5 text-left text-sm font-medium ${
                      on
                        ? "border-accent bg-accent/5 ring-1 ring-accent"
                        : "border-forest/10 hover:border-forest/30"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border ${
                        on ? "border-accent bg-accent text-white" : "border-forest/30"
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
            <p className="mt-1 text-sm text-forest/60">
              Suggested for {address.trim() ? `${address.trim()}, ` : ""}
              {city} — based on who covers the address and who
              you&apos;ve booked before. Or post to the open board and
              let the first available installer claim it.
            </p>
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => setInstallerId("open")}
                className={`w-full rounded-lg border p-4 text-left ${
                  installerId === "open"
                    ? "border-accent bg-accent/5 ring-1 ring-accent"
                    : "border-forest/10 hover:border-forest/30"
                }`}
              >
                <span className="font-semibold">First available</span>
                <span className="block text-sm text-forest/60">
                  No preference — the first available verified installer
                  claims the job.
                </span>
              </button>
            </div>

            {yourInstallers.length > 0 && (
              <>
                <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-forest/50">
                  Your installers
                </h3>
                <div className="mt-2 space-y-3">
                  {yourInstallers.map((h) =>
                    installerButton(
                      h.installer,
                      `You've booked ${h.installer.businessName} ${h.bookings} time${h.bookings === 1 ? "" : "s"}`,
                    ),
                  )}
                </div>
              </>
            )}

            {recommendedInstallers.length > 0 && (
              <>
                <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-forest/50">
                  Recommended for this address
                </h3>
                <div className="mt-2 space-y-3">
                  {recommendedInstallers.map((i) => installerButton(i))}
                </div>
              </>
            )}

            {live && coveringCount === 0 && (
              <p className="mt-4 rounded-lg bg-cream p-4 text-sm text-forest/60 ring-1 ring-forest/5">
                No installer on Soldview covers {city} yet — nobody has
                listed it in their coverage. You can still post to the
                open board, but there&apos;s no local installer to
                suggest for this address today.
              </p>
            )}
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="font-semibold">Review and book</h2>
            {service === "installation" &&
              installer &&
              bundlePriceCents != null && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold">
                    Install only, or bundle the removal?
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setTakeBundle(false)}
                      className={`rounded-lg border p-3.5 text-left ${
                        !takeBundle
                          ? "border-accent bg-accent/5 ring-1 ring-accent"
                          : "border-forest/10 hover:border-forest/30"
                      }`}
                    >
                      <span className="font-semibold">Install only</span>
                      <span className="mt-0.5 block text-sm text-forest/60">
                        {basePriceCents != null
                          ? formatCents(basePriceCents)
                          : "Quoted on acceptance"}{" "}
                        — the removal is booked and priced separately
                        later
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTakeBundle(true)}
                      className={`rounded-lg border p-3.5 text-left ${
                        takeBundle
                          ? "border-accent bg-accent/5 ring-1 ring-accent"
                          : "border-forest/10 hover:border-forest/30"
                      }`}
                    >
                      <span className="font-semibold">
                        Install + Removal bundle
                      </span>
                      <span className="mt-0.5 block text-sm text-forest/60">
                        {formatCents(bundlePriceCents)} — the removal is
                        included when you need it
                      </span>
                    </button>
                  </div>
                </div>
              )}
            <dl className="mt-4 space-y-2.5 text-sm">
              {[
                ["Service", serviceLabel],
                ["Property", `${address || "—"}, ${city}${zip ? ` ${zip}` : ""}`],
                ["Date needed", date || "First available"],
                ["Equipment", equipment.join(", ") || "None"],
                ["Installer", installer ? installer.businessName : "Open board"],
                [
                  "Price",
                  bundleCovered
                    ? "$0 — covered by the install bundle"
                    : bundleApplies && priceCents != null
                      ? `${formatCents(priceCents)} (install + removal bundle)`
                      : priceCents
                        ? `${formatCents(priceCents)} (${priceIsInstallerRate ? "installer rate" : "Soldview standard rate"})`
                        : "Quoted on acceptance",
                ],
                ["Notes", notes || "—"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6 border-b border-forest/5 pb-2">
                  <dt className="text-forest/60">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {submitted ? (
              live && createdJobId ? (
                <div className="mt-5 rounded-md bg-cream p-4 text-sm ring-1 ring-forest/10">
                  <p>
                    <strong>Job posted.</strong> It&apos;s on the board with
                    its status timeline — the installer gets to work from
                    there.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={`/jobs/${createdJobId}`}
                      className="rounded-md bg-forest px-4 py-2 font-semibold text-white hover:bg-forest-light"
                    >
                      View the job
                    </Link>
                    <Link
                      href="/agent"
                      className="rounded-md border border-forest/15 px-4 py-2 font-semibold"
                    >
                      Back to dashboard
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-md bg-cream p-4 text-sm ring-1 ring-forest/10">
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
          className="inline-flex min-h-12 items-center gap-1 rounded-md border border-forest/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        {step < 4 && (
          <button
            type="button"
            disabled={step === 1 && !address.trim()}
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            className="inline-flex min-h-12 items-center gap-1 rounded-md bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-40"
          >
            Continue <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
