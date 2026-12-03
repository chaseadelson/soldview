"use client";

/**
 * AutoRefresh — quiet live updates for watch-mode pages: re-runs the
 * server render every `intervalMs` and whenever the tab regains focus,
 * so the agent watching /jobs/[id] sees the stepper advance as the
 * installer works — no manual reload, no websockets to babysit.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AutoRefresh({
  intervalMs = 20000,
}: {
  intervalMs?: number;
}) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), intervalMs);
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [router, intervalMs]);

  return null;
}
