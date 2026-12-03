import {
  ClipboardList,
  Flag,
  Home,
  Map,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import DashboardShell, { StatCard } from "@/components/DashboardShell";
import DemoBadge from "@/components/DemoBadge";
import { requireRole } from "@/lib/auth";
import { formatCents, platformConfig } from "@/lib/config";
import { seedFeatureFlags, seedInstallers } from "@/lib/seed";

const NAV = [
  { label: "Home", href: "/admin", icon: Home },
  { label: "Users", href: "/admin", icon: Users },
  { label: "Jobs", href: "/admin", icon: ClipboardList },
  { label: "Coverage", href: "/admin", icon: Map },
  { label: "Flags", href: "/admin", icon: Flag },
  { label: "Settings", href: "/admin", icon: Settings },
];

/**
 * /admin — Taresic administration SHELL (spec §14). In production this is
 * permission-controlled (profiles.role = 'admin', enforced by RLS) — never
 * reachable by flipping a UI toggle. Shows the management structure:
 * approvals, job monitoring, coverage/expansion, revenue, flags, settings.
 */
export default async function AdminDashboard() {
  await requireRole("admin");
  const { pricing } = platformConfig;
  return (
    <DashboardShell
      title="Taresic Admin"
      subtitle="Marketplace operations, approvals and expansion — Orlando first."
      nav={NAV}
      active="Home"
    >
      <div className="mb-4 flex items-center gap-2">
        <DemoBadge />
        <span className="text-xs text-navy/50">
          Admin shell — sample data, live wiring next
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Installers" value={String(seedInstallers.length)} hint="1 real · 4 demo" />
        <StatCard label="Pending approvals" value="1" hint="Demo figure" />
        <StatCard label="Open disputes" value="0" />
        <StatCard
          label="Subscription MRR (target)"
          value={formatCents(10 * pricing.installerMonthlyCents + 20 * pricing.agentMonthlyCents)}
          hint="Seed goal: 10 installers + 20 agents"
        />
      </div>

      <section className="mt-6 rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
        <h2 className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-5 w-5 text-accent" aria-hidden /> Installer
          approvals
        </h2>
        <ul className="mt-3 divide-y divide-navy/5 text-sm">
          {seedInstallers.map((i) => (
            <li key={i.id} className="flex items-center justify-between py-2.5">
              <span>
                <span className="font-semibold">{i.businessName}</span>{" "}
                <span className="text-navy/60">· {i.baseTown}</span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  i.verified
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-accent/15 text-accent-dark"
                }`}
              >
                {i.verified ? "Verified" : "Pending review"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
          <h2 className="font-bold">Platform settings</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-navy/60">Agent subscription</dt>
              <dd className="font-semibold">
                {formatCents(pricing.agentMonthlyCents)}/mo
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-navy/60">Installer subscription</dt>
              <dd className="font-semibold">
                {formatCents(pricing.installerMonthlyCents)}/mo
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-navy/60">Founding discount</dt>
              <dd className="font-semibold">{pricing.foundingDiscountPct}%</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-navy/60">Per-job fee</dt>
              <dd className="font-semibold">
                {formatCents(pricing.perJobFeeCents)} (launch policy)
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-navy/50">
            Mirrors the <code>settings</code> table — prototype values, not
            final pricing.
          </p>
        </section>

        <section className="rounded-xl bg-card p-5 shadow-sm ring-1 ring-navy/5">
          <h2 className="font-bold">Feature flags</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {seedFeatureFlags.map((f) => (
              <li key={f.key} className="flex items-center justify-between gap-3">
                <span>
                  <span className="font-mono font-medium">{f.key}</span>
                  <span className="block text-xs text-navy/50">{f.description}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    f.enabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-navy/10 text-navy/60"
                  }`}
                >
                  {f.enabled ? "On" : "Off"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-6 rounded-lg bg-card p-4 text-sm text-navy/60 ring-1 ring-navy/5">
        Coverage management: Orlando is the only live market. City-by-city
        expansion stays behind the <code>second_city</code> flag until the
        Orlando bars are met (5 installers, 10+ agents, a second installer
        completing jobs independently).
      </p>
    </DashboardShell>
  );
}
