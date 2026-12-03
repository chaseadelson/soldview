"use client";

/**
 * The installer dashboard's "Accepting new jobs" toggle — writes
 * installer_profiles.available for the signed-in installer (the draft
 * RLS already scopes the update to their own row). Optimistic: the
 * checkbox flips immediately and a failure flips it back with a note.
 */

import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

export default function AvailabilityToggle({
  initialAvailable,
}: {
  initialAvailable: boolean;
}) {
  const [available, setAvailable] = useState(initialAvailable);
  const [note, setNote] = useState<string | null>(null);

  async function onChange(next: boolean) {
    const supabase = getBrowserClient();
    if (!supabase) return;
    setAvailable(next);
    setNote(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setAvailable(!next);
      setNote("Couldn't save — you're signed out.");
      return;
    }
    const { error } = await supabase
      .from("installer_profiles")
      .update({ available: next })
      .eq("profile_id", user.id);
    if (error) {
      setAvailable(!next);
      setNote("Couldn't save — try again.");
    } else {
      setNote(next ? "You're bookable." : "Paused — hidden as unavailable.");
    }
  }

  return (
    <div className="mt-4 rounded-lg bg-cream px-4 py-3 ring-1 ring-navy/5">
      <label className="flex items-center justify-between">
        <span className="text-sm font-medium">Accepting new jobs this week</span>
        <input
          type="checkbox"
          checked={available}
          onChange={(e) => void onChange(e.target.checked)}
          className="h-5 w-5 accent-[#DA693D]"
          aria-label="Accepting new jobs this week"
        />
      </label>
      {note && <p className="mt-1.5 text-xs text-navy/60">{note}</p>}
    </div>
  );
}
