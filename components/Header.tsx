import Link from "next/link";
import { Signpost } from "lucide-react";
import { platformConfig } from "@/lib/config";

/** Top site header. Role switching lives in the account area in production
 *  (permission-controlled), not as a public toggle — per the spec. */
export default function Header() {
  return (
    <header className="sticky top-0 z-40 bg-navy text-white shadow-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <Signpost className="h-5 w-5 text-accent" aria-hidden />
          <span className="text-lg font-extrabold tracking-[0.18em]">
            {platformConfig.brand.name}
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
          <Link href="/marketplace" className="hover:text-accent">
            Marketplace
          </Link>
          <Link href="/order" className="hover:text-accent">
            Book a job
          </Link>
          <Link href="/login" className="hover:text-accent">
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-md bg-accent px-3.5 py-2 font-semibold text-white hover:bg-accent-dark"
          >
            Get started
          </Link>
        </nav>
        <Link
          href="/signup"
          className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold sm:hidden"
        >
          Join
        </Link>
      </div>
    </header>
  );
}
