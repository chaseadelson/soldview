/**
 * JobStepper — the dot-to-dot progress header for /jobs/[id] run mode.
 *
 * Four dots — Accepted → En route → Arrived → Done — joined by a line
 * that fills with the accent color as stages complete. The mapping is
 * purely a read of the job's real database status:
 *
 *   requested / awaiting_acceptance → dot 0 current, nothing filled
 *   accepted / scheduled            → dot 0 filled, dot 1 current
 *   en_route                        → dot 0 filled, dot 1 current
 *   arrived / in_progress /
 *   awaiting_photo_confirmation     → dots 0–1 filled, dot 2 current
 *   completed                       → all filled, Done checked
 *
 * Rendered on the forest stage band, so the palette is cream/accent.
 * Pure presentational component — safe in a server component.
 */

import { Check } from "lucide-react";
import type { JobStatusId } from "@/lib/config";

const STAGES = ["Accepted", "En route", "Arrived", "Done"] as const;

export function stepperProgress(status: JobStatusId): {
  /** Index of the stage the job is currently on. */
  active: number;
  /** How many leading dots are fully filled (drives the line fill). */
  filled: number;
} {
  switch (status) {
    case "accepted":
    case "scheduled":
    case "en_route":
      return { active: 1, filled: 1 };
    case "arrived":
    case "in_progress":
    case "awaiting_photo_confirmation":
      return { active: 2, filled: 2 };
    case "completed":
      return { active: 3, filled: 3 };
    default:
      // requested / awaiting_acceptance (and the terminal states, which
      // don't render the stepper).
      return { active: 0, filled: 0 };
  }
}

export default function JobStepper({ status }: { status: JobStatusId }) {
  const { active, filled } = stepperProgress(status);
  const fillPct = (filled / (STAGES.length - 1)) * 100;

  return (
    <ol
      className="relative flex items-start justify-between"
      aria-label={`Progress: stage ${active + 1} of ${STAGES.length}, ${STAGES[active]}`}
    >
      {/* Track + fill — inset by half a dot so the line runs dot-center
          to dot-center; the fill animates when the status advances. */}
      <span
        className="absolute left-[26px] right-[26px] top-[13px] h-[3px] rounded-full bg-white/15"
        aria-hidden
      />
      <span
        className="absolute left-[26px] top-[13px] h-[3px] rounded-full bg-sage-mid transition-[width] duration-700 ease-out"
        style={{
          width: `calc((100% - 52px) * ${fillPct / 100})`,
        }}
        aria-hidden
      />
      {STAGES.map((label, i) => {
        const isFilled = i < filled || status === "completed";
        const isCurrent = i === active && status !== "completed";
        return (
          <li
            key={label}
            className="relative z-10 flex w-[52px] flex-col items-center"
            aria-current={isCurrent ? "step" : undefined}
          >
            <span
              className={`flex items-center justify-center rounded-full transition-all duration-500 ${
                isCurrent
                  ? "stepper-dot-current h-[26px] w-[26px] bg-sage-mid ring-4 ring-sage-mid/30"
                  : isFilled
                    ? "h-[26px] w-[26px] bg-sage-mid"
                    : "h-[26px] w-[26px] bg-forest-light ring-2 ring-white/25"
              }`}
              aria-hidden
            >
              {isFilled ? (
                <Check className="h-4 w-4 text-white" strokeWidth={3} />
              ) : isCurrent ? (
                <span className="h-2 w-2 rounded-full bg-white" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
              )}
            </span>
            <span
              className={`mt-2 text-center text-[11px] leading-tight ${
                isCurrent
                  ? "font-bold text-white"
                  : isFilled
                    ? "font-semibold text-white/85"
                    : "text-white/45"
              }`}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
