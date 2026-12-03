import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";
import { formatCents, platformConfig } from "@/lib/config";

export default function SignupPage() {
  const { pricing } = platformConfig;
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">Create your account</h1>
      <p className="mt-2 text-sm leading-relaxed text-navy/60">
        Agents {formatCents(pricing.agentMonthlyCents)}/mo · Installers{" "}
        {formatCents(pricing.installerMonthlyCents)}/mo · Founding members
        save {pricing.foundingDiscountPct}% (prototype pricing — not final).
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-navy underline underline-offset-4 hover:text-accent-dark"
        >
          Log in
        </Link>
      </p>
      <div className="mt-8">
        <AuthForm mode="signup" />
      </div>
      <p className="mt-8 text-xs leading-relaxed text-navy/45">
        Subscriptions are billed through Stripe once payments are enabled —
        signing up today creates your account only; nothing is charged.
      </p>
    </AuthShell>
  );
}
