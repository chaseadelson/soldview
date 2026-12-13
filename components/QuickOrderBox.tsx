"use client";

/**
 * The agent home's one-sentence box (from the owner's mockups):
 * type the job the way you'd say it, tap Draft order, and land in
 * /order with the sentence carried over (?q=) — OrderFlow runs the
 * existing quick-order parser there. The parser is NOT duplicated
 * here; this box only transports the sentence.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PencilLine, Sparkles } from "lucide-react";

export default function QuickOrderBox() {
  const router = useRouter();
  const [text, setText] = useState("");

  function go() {
    const q = text.trim();
    router.push(q ? `/order?q=${encodeURIComponent(q)}` : "/order");
  }

  return (
    <div>
      <div className="flex items-center gap-2.5 rounded-[20px] bg-card px-4 py-3.5 shadow-sm ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
        <Sparkles className="h-5 w-5 shrink-0 text-accent" aria-hidden />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") go();
          }}
          placeholder="Describe your next job…"
          aria-label="Describe your next job in one sentence"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-forest outline-none placeholder:text-forest/40"
        />
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={go}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-forest px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-forest-deep active:scale-[0.98]"
        >
          <PencilLine className="h-4.5 w-4.5" aria-hidden />
          Draft order
        </button>
      </div>
    </div>
  );
}
