import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/**
 * Dashboard frame shared by /agent, /installer and /admin: a sidebar on
 * desktop and a bottom tab bar on mobile, per the spec's mobile navigation
 * (agent: Home, Explore, Orders, Messages, Account — installer: Home, Jobs,
 * Routes, Inventory, Account). These are SHELLS: they show the structure and
 * demo data; wiring them to live queries is the next build step.
 */
export default function DashboardShell({
  title,
  subtitle,
  nav,
  active,
  children,
}: {
  title: string;
  subtitle: string;
  nav: NavItem[];
  active: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:pb-10">
      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Desktop sidebar */}
        <aside className="hidden w-52 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1">
            {nav.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium ${
                  item.label === active
                    ? "bg-navy text-white"
                    : "text-navy/70 hover:bg-navy/5"
                }`}
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-navy/70">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-navy/10 bg-white lg:hidden"
        aria-label="Dashboard"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {nav.slice(0, 5).map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${
                item.label === active ? "text-accent-dark" : "text-navy/60"
              }`}
            >
              <item.icon className="h-5 w-5" aria-hidden />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

/** Small stat card used across the dashboard shells. */
export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl bg-card p-4 shadow-sm ring-1 ring-navy/5">
      <p className="text-xs font-semibold uppercase tracking-wide text-navy/50">
        {label}
      </p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-navy/60">{hint}</p>}
    </div>
  );
}
