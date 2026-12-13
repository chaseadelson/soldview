import { isSupabaseConfigured } from "@/lib/supabase/server";
import { Info } from "lucide-react";

/**
 * Site-wide honesty banner: when no Supabase project is connected the whole
 * app is in demo mode, and we say so plainly instead of pretending the seed
 * data is live.
 */
export default async function DemoBanner() {
  if (isSupabaseConfigured()) return null;
  return (
    <div className="bg-accent/10 border-b border-accent/30">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-[13px] font-medium text-forest">
        <Info className="h-4 w-4 shrink-0 text-accent" aria-hidden />
        <p>
          <strong>Demo mode</strong> — connect Supabase to enable accounts and
          live data. Everything shown is sample data.
        </p>
      </div>
    </div>
  );
}
