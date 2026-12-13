import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import ResetPasswordClient from "./ResetPasswordClient";

/**
 * /reset-password — request a reset link, or (mode=update, after the
 * /auth/callback exchange) set the new password.
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const mode = (await searchParams).mode === "update" ? "update" : "request";
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">
        {mode === "update" ? "Set a new password" : "Reset your password"}
      </h1>
      <p className="mt-2 text-sm text-forest/60">
        {mode === "update"
          ? "Choose a new password for your Soldview account."
          : "Enter your account email and we'll send you a reset link."}{" "}
        <Link
          href="/login"
          className="font-semibold text-forest underline underline-offset-4 hover:text-accent-dark"
        >
          Back to log in
        </Link>
      </p>
      <div className="mt-8">
        <ResetPasswordClient initialMode={mode} />
      </div>
    </AuthShell>
  );
}
