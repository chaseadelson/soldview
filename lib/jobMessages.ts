/**
 * In-job messaging on top of job_events (agent experience round 2,
 * "Access needed").
 *
 * Data-model note: job_events.status is NOT NULL (the 11-state enum),
 * so a message row carries the job's CURRENT status and is told apart
 * from lifecycle entries by a note prefix. That keeps messaging
 * inside the existing party-only RLS — no new table, no new lifecycle
 * state, no migration.
 *
 * The "polish" is deterministic templating only — no external AI, no
 * API key. The installer always reviews/edits the draft and approves
 * it before it sends (standing rule: system drafts, human confirms).
 */

export const ACCESS_PREFIX = "Access needed — ";
export const AGENT_REPLY_PREFIX = "Agent reply — ";
export const INSTALLER_REPLY_PREFIX = "Installer reply — ";

export type JobMessageKind = "access" | "agent_reply" | "installer_reply";

/** Which kind of message a job_events note is, or null for lifecycle. */
export function messageKind(note: string | null): JobMessageKind | null {
  if (!note) return null;
  if (note.startsWith(ACCESS_PREFIX)) return "access";
  if (note.startsWith(AGENT_REPLY_PREFIX)) return "agent_reply";
  if (note.startsWith(INSTALLER_REPLY_PREFIX)) return "installer_reply";
  return null;
}

/** The message text with its prefix stripped. */
export function messageBody(note: string | null): string {
  if (!note) return "";
  const kind = messageKind(note);
  if (kind === "access") return note.slice(ACCESS_PREFIX.length);
  if (kind === "agent_reply") return note.slice(AGENT_REPLY_PREFIX.length);
  if (kind === "installer_reply") {
    return note.slice(INSTALLER_REPLY_PREFIX.length);
  }
  return note;
}

/** Tidy a rough field note into a clean sentence. */
export function cleanRoughNote(raw: string): string {
  let s = raw.trim().replace(/\s+/g, " ");
  if (!s) return "";
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (!/[.!?]$/.test(s)) s += ".";
  return s;
}

/**
 * Turn an installer's rough access note into a polite, ready-to-send
 * message for the agent. Deterministic template — the installer edits
 * and approves before sending.
 */
export function draftAccessMessage(
  roughNote: string,
  opts: { businessName: string | null; address: string },
): string {
  const sentence = cleanRoughNote(roughNote);
  if (!sentence) return "";
  const midSentence =
    sentence.charAt(0).toLowerCase() + sentence.slice(1);
  const who = opts.businessName
    ? `this is ${opts.businessName}`
    : "this is your sign installer";
  return (
    `Hi, ${who} — I'm at ${opts.address} for the sign job and I need a ` +
    `hand with access: ${midSentence} ` +
    `Please reply right here in the job and I'll take it from there. Thanks!`
  );
}

/**
 * True when the latest message in a thread is an access request the
 * agent hasn't answered yet — drives the prominent banner in the
 * agent's watch view.
 */
export function accessNeedsReply(
  messages: { kind: JobMessageKind }[],
): boolean {
  if (messages.length === 0) return false;
  const lastAccess = [...messages]
    .reverse()
    .findIndex((m) => m.kind === "access");
  if (lastAccess === -1) return false;
  const after = messages.slice(messages.length - lastAccess);
  return !after.some((m) => m.kind === "agent_reply");
}
