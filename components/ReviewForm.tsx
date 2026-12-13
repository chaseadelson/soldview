"use client";

/**
 * Post-completion review form on /jobs/[id] (agent only, shown when
 * the job is completed and has no review yet). Writes one row to
 * `reviews` — the database enforces one review per job and, after
 * migration 20261202000004, that only the job's own agent can write
 * it for a completed job. Marketplace ratings read these rows live.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/client";

export default function ReviewForm({
  jobId,
  installerId,
  installerLabel,
}: {
  jobId: string;
  installerId: string;
  installerLabel: string;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setBusy(false);
      setError("You need to be signed in to leave a review.");
      return;
    }
    const { error: insertError } = await supabase.from("reviews").insert({
      job_id: jobId,
      agent_id: user.id,
      installer_id: installerId,
      rating,
      text: text.trim() || null,
    });
    setBusy(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    router.refresh();
  }

  return (
    <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-forest/5">
      <h2 className="font-bold">Review {installerLabel}</h2>
      <form onSubmit={submit} className="mt-3">
        <div className="flex gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              onClick={() => setRating(n)}
              className="p-1"
            >
              <Star
                className={`h-7 w-7 ${n <= rating ? "fill-accent text-accent" : "text-forest/25"}`}
                aria-hidden
              />
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="On time, clean install, photo proof within the hour…"
          className="mt-3 w-full rounded-md border border-forest/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
        />
        <button
          type="submit"
          disabled={busy}
          className="mt-3 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-dark disabled:opacity-60"
        >
          {busy ? "Saving…" : "Submit review"}
        </button>
        {error && (
          <p className="mt-3 rounded-md bg-accent/10 p-3 text-sm text-accent-dark ring-1 ring-accent/30">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
