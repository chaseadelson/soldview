import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/**
 * Dashboard frame shared by /agent, /installer and /admin: a sidebar
 * on desktop and a bottom tab bar on mobile. The v3.0 chrome: cream
 * ground, serif page titles, soft line borders, and a role-split
 * bottom nav (lib/nav.ts — installer: Home, Routes, Inventory,
 * Profile; agent: Home, Orders, Signs, Profile).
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
  const mobileItems = nav.slice(0, 5);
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
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                  item.label === active
                    ? "bg-forest text-white shadow-sm"
                    : "text-forest/70 hover:bg-sand"
                }`}
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2rem] font-semibold leading-tight tracking-tight">
            {title}
          </h1>
          <p className="mt-1 text-sm text-forest/70">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden"
        aria-label="Dashboard"
      >
        <div
          className="mx-auto grid max-w-lg"
          style={{
            gridTemplateColumns: `repeat(${mobileItems.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${
                item.label === active
                  ? "font-bold text-forest"
                  : "font-medium text-forest/50"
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
    <div className="rounded-[20px] bg-card p-4 shadow-sm ring-1 ring-line">
      <p className="text-xs font-semibold uppercase tracking-wide text-forest/50">
        {label}
      </p>
      <p className="mt-1 font-display text-[1.7rem] font-semibold leading-none">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-forest/60">{hint}</p>}
    </div>
  );
}

/**
 * Mock-style stat tile (v3.0 installer/agent homes): sand-tinted,
 * big serif number with a small label under it.
 */
export function StatTile({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-[20px] bg-sand px-4 py-4 ring-1 ring-line/60">
      <p className="font-display text-[1.9rem] font-semibold leading-none">
        {value}
      </p>
      <p className="mt-1.5 text-[13px] font-medium text-forest/60">{label}</p>
    </div>
  );
}
