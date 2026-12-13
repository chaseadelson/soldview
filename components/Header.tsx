import Link from "next/link";
import { Signpost } from "lucide-react";
import SignOutButton from "@/components/SignOutButton";
import { getCurrentRole, roleHome } from "@/lib/auth";
import { platformConfig } from "@/lib/config";
import { createServerClient } from "@/lib/supabase/server";

/**
 * Top site header. Role switching lives in the account area in
 * production (permission-controlled), not as a public toggle — per
 * the spec. When a session exists, the public Log in / Get started
 * links give way to the user's dashboard link and a sign-out control;
 * in demo mode (or signed out) the original links render.
 */
export default async function Header() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  const role = user ? await getCurrentRole() : null;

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
          {/* No Marketplace link (v2.9): the browsable directory is
              retired — installer suggestions live inside the order
              flow, so there is no directory for any role to visit. */}
          {/* Booking is an agent action (Chase's rule, 2026-12-06):
              installers and admins never see a Book CTA — not hidden,
              not disabled, absent. Signed-out visitors keep it. */}
          {(!user || role === "agent") && (
            <Link href="/order" className="hover:text-accent">
              Book a job
            </Link>
          )}
          {user ? (
            <>
              <Link
                href={role ? roleHome[role] : "/"}
                className="hover:text-accent"
              >
                Dashboard
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-accent">
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-accent px-3.5 py-2 font-semibold text-white hover:bg-accent-dark"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
        {user ? (
          <span className="flex items-center gap-4 text-sm font-medium sm:hidden">
            <Link href={role ? roleHome[role] : "/"}>Dashboard</Link>
            <SignOutButton />
          </span>
        ) : (
          <Link
            href="/signup"
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold sm:hidden"
          >
            Join
          </Link>
        )}
      </div>
    </header>
  );
}
