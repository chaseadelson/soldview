"use client";

/**
 * In-job messaging (agent experience round 2, "Access needed").
 *
 * The installer types a rough note; the app drafts a clean message
 * (deterministic template in lib/jobMessages — no external AI); the
 * installer reviews, edits and approves before it sends. Messages are
 * job_events rows (note prefixes), so they inherit the party-only RLS
 * and show in the job for both sides. The agent sees an unanswered
 * access request as a banner and replies right in the job — no phone
 * tag. Sends go through the signed-in user's own session.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MessageSquare, Send, Sparkles } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";
import {
  ACCESS_PREFIX,
  AGENT_REPLY_PREFIX,
  INSTALLER_REPLY_PREFIX,
  accessNeedsReply,
  draftAccessMessage,
  type JobMessageKind,
} from "@/lib/jobMessages";

export interface ThreadMessage {
  id: string;
  kind: JobMessageKind;
  body: string;
  actorLabel: string | null;
  createdAt: string;
}

const KIND_LABEL: Record<JobMessageKind, string> = {
  access: "Access request",
  agent_reply: "Agent",
  installer_reply: "Installer",
};

export default function JobMessaging({
  jobId,
  status,
  viewer,
  businessName,
  address,
  messages,
  canRequestAccess,
}: {
  jobId: string;
  /** Current job status — message rows carry it (job_events.status is
   *  NOT NULL); the note prefix is what marks them as messages. */
  status: string;
  viewer: "installer" | "agent";
  businessName: string | null;
  address: string;
  messages: ThreadMessage[];
  /** Installer only, and only while the job is actively being worked. */
  canRequestAccess: boolean;
}) {
  const router = useRouter();
  const [rough, setRough] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsReply = viewer === "agent" && accessNeedsReply(messages);

  async function send(note: string): Promise<boolean> {
    const supabase = getBrowserClient();
    if (!supabase) {
      setError("Messaging needs the live app — sign in to send.");
      return false;
    }
    setBusy(true);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("You're signed out — sign back in to send.");
      return false;
    }
    const { error: insertError } = await supabase.from("job_events").insert({
      job_id: jobId,
      status,
      note,
      actor_id: user.id,
    });
    setBusy(false);
    if (insertError) {
      setError(insertError.message);
      return false;
    }
    router.refresh();
    return true;
  }

  async function sendAccess() {
    if (!draft?.trim()) return;
    if (await send(`${ACCESS_PREFIX}${draft.trim()}`)) {
      setDraft(null);
      setRough("");
    }
  }

  async function sendReply() {
    const text = reply.trim();
    if (!text) return;
    const prefix =
      viewer === "agent" ? AGENT_REPLY_PREFIX : INSTALLER_REPLY_PREFIX;
    if (await send(`${prefix}${text}`)) setReply("");
  }

  return (
    <section
      aria-label="Job messages"
      className="rounded-[20px] bg-card p-5 shadow-sm ring-1 ring-line"
    >
      <h2 className="flex items-center gap-2 font-bold">
        <MessageSquare className="h-5 w-5 text-accent" aria-hidden />
        Messages on this job
      </h2>

      {needsReply && (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium leading-relaxed text-amber-900 ring-1 ring-amber-200">
          Your installer needs access help at this stop — reply below so
          they can finish without phone tag.
        </p>
      )}

      {messages.length === 0 ? (
        <p className="mt-3 text-sm text-forest/60">
          No messages yet.
          {viewer === "installer"
            ? " If you can't get in at the property, use Access needed below — the agent answers right here."
            : " If the installer hits an access problem, their request shows up here and you can answer in the job."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {messages.map((m) => (
            <li
              key={m.id}
              className={
                m.kind === "access"
                  ? "rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200"
                  : "rounded-xl bg-cream px-4 py-3 ring-1 ring-forest/5"
              }
            >
              <p className="flex flex-wrap items-center gap-x-2 text-xs font-semibold uppercase tracking-wide text-forest/50">
                {m.kind === "access" && (
                  <KeyRound className="h-3.5 w-3.5 text-amber-600" aria-hidden />
                )}
                <span>
                  {KIND_LABEL[m.kind]}
                  {m.actorLabel ? ` · ${m.actorLabel}` : ""}
                </span>
                <span className="font-normal normal-case tracking-normal">
                  {new Date(m.createdAt).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed">{m.body}</p>
            </li>
          ))}
        </ul>
      )}

      {viewer === "installer" && canRequestAccess && (
        <div className="mt-5 border-t border-forest/5 pt-4">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="h-4 w-4 text-accent" aria-hidden />
            Access needed?
          </h3>
          {draft === null ? (
            <>
              <label
                className="mt-2 block text-sm text-forest/60"
                htmlFor="access-rough"
              >
                Jot the problem in your own words — the app drafts a
                clean message and you approve it before it sends.
              </label>
              <textarea
                id="access-rough"
                value={rough}
                onChange={(e) => setRough(e.target.value)}
                rows={2}
                placeholder="e.g. gate locked, need code"
                className="mt-2 w-full rounded-lg border border-forest/15 px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
              <button
                type="button"
                disabled={busy || !rough.trim()}
                onClick={() =>
                  setDraft(
                    draftAccessMessage(rough, { businessName, address }),
                  )
                }
                className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" aria-hidden /> Draft the message
              </button>
            </>
          ) : (
            <>
              <label
                className="mt-2 block text-sm text-forest/60"
                htmlFor="access-draft"
              >
                Review and edit — nothing sends until you approve it.
              </label>
              <textarea
                id="access-draft"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={4}
                className="mt-2 w-full rounded-lg border border-forest/15 px-3 py-2 text-sm leading-relaxed outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !draft.trim()}
                  onClick={() => void sendAccess()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-deep disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden />
                  {busy ? "Sending…" : "Approve & send"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDraft(null)}
                  className="min-h-11 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-forest/70 hover:bg-cream"
                >
                  Back to my note
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {(viewer === "agent" || messages.length > 0) && (
        <div className="mt-5 border-t border-forest/5 pt-4">
          <label className="block text-sm font-semibold" htmlFor="job-reply">
            {viewer === "agent" ? "Reply to the installer" : "Reply"}
          </label>
          <textarea
            id="job-reply"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={2}
            placeholder={
              viewer === "agent"
                ? "e.g. Gate code is 4417 — side gate by the garage"
                : "e.g. Got it, heading back now"
            }
            className="mt-2 w-full rounded-lg border border-forest/15 px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <button
            type="button"
            disabled={busy || !reply.trim()}
            onClick={() => void sendReply()}
            className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden />
            {busy ? "Sending…" : "Send reply"}
          </button>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}
