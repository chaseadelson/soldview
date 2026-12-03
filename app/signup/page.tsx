import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import { formatCents, platformConfig } from "@/lib/config";

export default function SignupPage() {
  const { pricing } = platformConfig;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Join Taresic</h1>
      <p className="mt-1 text-sm text-navy/70">
        Agents {formatCents(pricing.agentMonthlyCents)}/mo · Installers{" "}
        {formatCents(pricing.installerMonthlyCents)}/mo · Founding members save{" "}
        {pricing.foundingDiscountPct}% (prototype pricing — not final). Already
        have an account?{" "}
        <Link href="/login" className="font-semibold text-accent-dark underline">
          Log in
        </Link>
      </p>
      <div className="mt-6 rounded-xl bg-card p-6 shadow-sm ring-1 ring-navy/5">
        <AuthForm mode="signup" />
      </div>
      <p className="mt-4 text-xs text-navy/50">
        Subscriptions are billed through Stripe once payments are enabled —
        signing up today creates your account only; nothing is charged.
      </p>
    </div>
  );
}
