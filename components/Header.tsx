import Link from "next/link";
import Logo from "@/components/Logo";
import { getCurrentRole, roleHome } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";

/**
 * Top site header (v3.0): cream bar, the sign-post mark + serif
 * wordmark, and — for signed-in users — a role badge chip like the
 * owner's mockups (INSTALLER / AGENT / ADMIN). Role switching lives
 * in the account area in production (permission-controlled), not as
 * a public toggle. When a session exists, the public Log in / Get
 * started links give way to the user's dashboard link; in demo mode
 * (or signed out) the original links render. Sign out is NOT in the
 * header (Chase, 2026-12-17: it was crammed into the corner and
 * wrapped on phone) — it lives at the bottom of the settings pages.
 */
export default async function Header() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  const role = user ? await getCurrentRole() : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream/95 shadow-[0_1px_0_rgba(29,70,52,0.04)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" aria-label="Soldview home" className="shrink-0">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-forest sm:flex">
          {/* No Marketplace link (v2.9): the browsable directory is
              retired — installer suggestions live inside the order
              flow, so there is no directory for any role to visit. */}
          {/* Booking is an agent action (Chase's rule, 2026-12-06):
              installers and admins never see a Book CTA — not hidden,
              not disabled, absent. Signed-out visitors keep it. */}
          {(!user || role === "agent") && (
            <Link href="/order" className="hover:text-accent-dark">
              Book a job
            </Link>
          )}
          {user ? (
            <>
              {role && (
                <span className="rounded-full bg-sage-pale px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-forest">
                  {role}
                </span>
              )}
              <Link
                href={role ? roleHome[role] : "/"}
                className="hover:text-accent-dark"
              >
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-accent-dark">
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-2xl bg-forest px-4 py-2.5 font-semibold text-white hover:bg-forest-deep"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
        {user ? (
          <span className="flex items-center gap-3 text-sm font-medium text-forest sm:hidden">
            {role && (
              <span className="rounded-full bg-sage-pale px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-forest">
                {role}
              </span>
            )}
            <Link href={role ? roleHome[role] : "/"}>Dashboard</Link>
          </span>
        ) : (
          <Link
            href="/signup"
            className="rounded-2xl bg-forest px-3.5 py-2 text-sm font-semibold text-white sm:hidden"
          >
            Join
          </Link>
        )}
      </div>
    </header>
  );
}
