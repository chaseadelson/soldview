import Link from "next/link";
import { Signpost } from "lucide-react";

/**
 * Entry card to /installer/gear — sits on the installer dashboard
 * and the Inventory page (owner's gear-up build, Jan 1, 2027).
 */
export default function GearUpCard() {
  return (
    <section className="mt-7">
      <Link
        href="/installer/gear"
        className="block rounded-[20px] bg-forest p-5 text-cream shadow-sm transition hover:bg-forest/95"
      >
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Signpost className="h-5 w-5" aria-hidden /> Gear up
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-cream/85">
          The exact posts, riders and tools to run jobs — with prices and
          buy links. A post pays for itself in the first couple of jobs.
        </p>
      </Link>
    </section>
  );
}
