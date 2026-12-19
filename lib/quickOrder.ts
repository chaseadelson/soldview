/**
 * lib/quickOrder.ts — "Book in one sentence" (agent experience #1).
 *
 * A deterministic, rules-based parser that turns one typed or dictated
 * sentence from an agent into a DRAFT order for the /order flow:
 *
 *   "Install my brokerage sign Friday. The HOA only allows posts
 *    inside the front mulch bed."
 *     → installation · next Friday · Sign panel + Vinyl post ·
 *       placement "Mulch bed"
 *
 * No external AI calls and no API keys — the same input always yields
 * the same draft, which is the point: the agent can trust what the
 * review screen shows. The parser NEVER submits anything. It reports
 * the fields it could not find (`missing`) and the order form asks for
 * exactly those — above all the property address, which a sentence
 * almost never carries. Standing rule: the system drafts, the human
 * reviews, edits and confirms.
 */

import { platformConfig, type ServiceId } from "./config";

/** Canonical equipment options for a job — the /order flow's step 3. */
export const ORDER_EQUIPMENT = [
  "Vinyl post",
  "Sign panel",
  "Sold rider",
  "Open house rider",
  "Solar light",
  "Lockbox",
] as const;

export type OrderEquipment = (typeof ORDER_EQUIPMENT)[number];

export interface QuickOrderDraft {
  service: ServiceId | null;
  /** yyyy-mm-dd, or null when the sentence names no date. */
  scheduledDate: string | null;
  /** Display label for the parsed date, e.g. "Friday, Dec 11". */
  scheduledDateLabel: string | null;
  address: string | null;
  /** A coverage town named in the sentence, or null (form default). */
  city: string | null;
  zip: string | null;
  equipment: OrderEquipment[];
  /** The sign/panel mention as written, e.g. "my brokerage sign". */
  signMention: string | null;
  /** Where the sign goes — ONLY when the sentence names a placement,
   *  as a canonical label ("Mulch bed", "Front yard", …). Empty when
   *  it doesn't: never leftover sentence fragments. The draft review
   *  asks placement as its own question instead. */
  placementNotes: string;
  /** Essentials the form still has to ask for — never guessed. */
  missing: ("address" | "service")[];
}

interface Span {
  start: number;
  end: number;
}

function findSpan(text: string, re: RegExp): (Span & { match: string }) | null {
  const m = re.exec(text);
  if (!m || m.index === undefined) return null;
  return { start: m.index, end: m.index + m[0].length, match: m[0] };
}

// ── Dates ───────────────────────────────────────────────────────────────────

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

const MONTH_INDEX: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const c = startOfDay(d);
  c.setDate(c.getDate() + n);
  return c;
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function makeDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null; // e.g. Feb 30 rolled over — not a real date
  }
  return d;
}

function parseDate(
  text: string,
  now: Date,
): { date: Date; span: Span } | null {
  const today = startOfDay(now);

  const named = findSpan(
    text,
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?\b/i,
  );
  if (named) {
    const monthName = named.match
      .replace(/[^a-z]/gi, "")
      .slice(0, 4)
      .toLowerCase();
    const month =
      MONTH_INDEX[monthName] ?? MONTH_INDEX[monthName.slice(0, 3)];
    const parts = named.match.match(/(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?\s*$/i);
    if (month && parts) {
      const day = Number(parts[1]);
      let year = parts[2] ? Number(parts[2]) : today.getFullYear();
      let d = makeDate(year, month, day);
      if (d && !parts[2] && d < today) {
        year += 1; // "Dec 3" said on Dec 20 means next year's
        d = makeDate(year, month, day);
      }
      if (d) return { date: d, span: named };
    }
  }

  const numeric = findSpan(text, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (numeric) {
    const bits = numeric.match.split("/").map((b) => Number(b));
    const [month, day] = bits;
    let year = bits[2] ?? today.getFullYear();
    if (year < 100) year += 2000;
    let d = makeDate(year, month, day);
    if (d && bits[2] === undefined && d < today) {
      d = makeDate(year + 1, month, day);
    }
    if (d) return { date: d, span: numeric };
  }

  const tomorrow = findSpan(text, /\btomorrow\b/i);
  if (tomorrow) return { date: addDays(today, 1), span: tomorrow };

  const todayWord = findSpan(text, /\btoday\b/i);
  if (todayWord) return { date: today, span: todayWord };

  const nextWeek = findSpan(text, /\bnext week\b/i);
  if (nextWeek) return { date: addDays(today, 7), span: nextWeek };

  const weekday = findSpan(
    text,
    /\b(?:(this|next)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)\b/i,
  );
  if (weekday) {
    const parts = weekday.match.toLowerCase().trim().split(/\s+/);
    const modifier = parts.length > 1 ? parts[0] : null;
    const target = WEEKDAY_INDEX[parts[parts.length - 1]];
    if (target !== undefined) {
      let delta = (target - today.getDay() + 7) % 7;
      if (modifier === "next") {
        delta = delta === 0 ? 7 : delta + 7;
      } else if (modifier !== "this" && delta === 0) {
        delta = 7; // bare "Friday" on a Friday means the coming one
      }
      return { date: addDays(today, delta), span: weekday };
    }
  }

  return null;
}

// ── Service ─────────────────────────────────────────────────────────────────

/**
 * Priority-ordered: the most specific phrase wins (an open-house rider
 * is a riders job, "remove the rider" is a riders job too), then
 * relocation / maintenance, then removal before installation so
 * "remove the post" never reads as an install because it says "post".
 */
function parseService(text: string): ServiceId | null {
  const t = text.toLowerCase();
  if (/\bopen house\b/.test(t) && !/\brider/.test(t)) return "open_house";
  if (/\briders?\b/.test(t)) return "riders";
  if (/\brelocat\w*\b/.test(t) || /\bmove\b/.test(t)) return "relocation";
  if (/\b(repair|fix|maintenance|straighten|replace)\b/.test(t)) {
    return "maintenance";
  }
  if (/\b(remov\w*|take ?down|pick ?up|collect)\b/.test(t)) return "removal";
  if (/\b(install\w*|put up|set up|post)\b/.test(t)) return "installation";
  return null;
}

// ── Address / city / zip ────────────────────────────────────────────────────

const STREET_SUFFIX =
  "(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd|Court|Ct|Circle|Cir|Way|Terrace|Ter|Place|Pl|Trail|Trl|Parkway|Pkwy|Highway|Hwy)";

function parseAddress(text: string): (Span & { match: string }) | null {
  return findSpan(
    text,
    new RegExp(
      `\\b\\d{1,6}\\s+(?:[A-Za-z0-9.'-]+\\s+){0,3}?${STREET_SUFFIX}\\b\\.?`,
      "i",
    ),
  );
}

function parseCity(text: string): string | null {
  const towns = [
    ...platformConfig.coverage.coreTowns,
    ...platformConfig.coverage.onRequestTowns,
    ...platformConfig.coverage.coastalOnRequest,
  ].sort((a, b) => b.length - a.length);
  const lower = text.toLowerCase();
  for (const town of towns) {
    if (lower.includes(town.toLowerCase())) return town;
  }
  return null;
}

// ── Equipment / sign mention ────────────────────────────────────────────────

function parseEquipment(
  text: string,
  service: ServiceId | null,
): { equipment: OrderEquipment[]; signMention: Span & { match: string } | null } {
  const t = text.toLowerCase();
  const found = new Set<OrderEquipment>();
  if (/\bsolar\b/.test(t)) found.add("Solar light");
  if (/\block ?box\b/.test(t)) found.add("Lockbox");
  if (/\bsold rider\b/.test(t)) found.add("Sold rider");
  if (/\bopen house rider\b/.test(t)) found.add("Open house rider");
  if (/\b(panel|sign panel)\b/.test(t)) found.add("Sign panel");
  if (/\bposts?\b/.test(t)) found.add("Vinyl post");

  const signMention = findSpan(
    text,
    /\b(?:my|the|our|a|an)\s+(?:[a-z][a-z-]*\s+)?sign\b/i,
  );
  // A mentioned sign is the panel (on its post, for an install) even
  // when the sentence never says the word "panel".
  if (signMention || /\bsign\b/.test(t)) {
    found.add("Sign panel");
    if (service === "installation" || service === "relocation") {
      found.add("Vinyl post");
    }
  }
  // Keep the canonical step-3 order, not mention order.
  return {
    equipment: ORDER_EQUIPMENT.filter((e) => found.has(e)),
    signMention,
  };
}

// ── Placement (only when the sentence actually names one) ───────────────────

/**
 * Placement is set ONLY from a recognizable placement phrase — never
 * from whatever words happen to be left over once the other fields
 * are extracted. "123 Palm Ave, only post, I'll bring my own sign"
 * names no placement, so placement comes back empty and the draft
 * review asks it as a question. Labels are canonical: the review's
 * tappable options use the same strings, so a placement found in the
 * sentence arrives preselected.
 */
const PLACEMENT_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\bmulch bed\b/i, label: "Mulch bed" },
  { re: /\bfront yard\b/i, label: "Front yard" },
  { re: /\bcurb(?:side)?\b/i, label: "Near the curb" },
  { re: /\bdriveway\b/i, label: "By the driveway" },
  { re: /\bcorner of the lot\b/i, label: "Corner of the lot" },
];

function parsePlacement(text: string): string {
  for (const { re, label } of PLACEMENT_PATTERNS) {
    if (re.test(text)) return label;
  }
  return "";
}

// ── The parser ──────────────────────────────────────────────────────────────

/**
 * Parse one agent sentence into a draft order. `now` is injectable for
 * tests; the UI passes the browser's current date.
 */
export function parseQuickOrder(text: string, now = new Date()): QuickOrderDraft {
  const input = text.replace(/\s+/g, " ").trim();

  const service = parseService(input);
  const date = parseDate(input, now);
  const addressHit = parseAddress(input);
  const zipHit = findSpan(input, /\b(\d{5})(?:-\d{4})?\b/);
  const city = parseCity(input);
  const { equipment, signMention } = parseEquipment(input, service);

  const missing: QuickOrderDraft["missing"] = [];
  if (!addressHit) missing.push("address");
  if (!service) missing.push("service");

  return {
    service,
    scheduledDate: date ? toIso(date.date) : null,
    scheduledDateLabel: date
      ? date.date.toLocaleDateString("en-US", {
          weekday: "long",
          month: "short",
          day: "numeric",
        })
      : null,
    address: addressHit ? addressHit.match.replace(/\s+/g, " ").trim() : null,
    city,
    zip: zipHit ? zipHit.match.slice(0, 5) : null,
    equipment,
    signMention: signMention ? signMention.match : null,
    placementNotes: parsePlacement(input),
    missing,
  };
}

/**
 * Split a stored job's composed notes (order flow writes the agent's
 * notes plus an "Equipment: a, b" line) back into its parts — used to
 * pre-fill a follow-on draft, e.g. a removal copied from an install.
 */
export function splitComposedNotes(notes: string | null): {
  notes: string;
  equipment: OrderEquipment[];
} {
  if (!notes) return { notes: "", equipment: [] };
  const kept: string[] = [];
  const equipment: OrderEquipment[] = [];
  for (const line of notes.split("\n")) {
    const m = line.match(/^Equipment:\s*(.+)$/);
    if (m) {
      for (const item of m[1].split(",").map((s) => s.trim())) {
        if ((ORDER_EQUIPMENT as readonly string[]).includes(item)) {
          equipment.push(item as OrderEquipment);
        }
      }
    } else if (line.trim()) {
      kept.push(line);
    }
  }
  return { notes: kept.join("\n"), equipment };
}
