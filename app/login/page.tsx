import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";

export default function LoginPage() {
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-sm text-navy/60">
        Log in to your Soldview account. New here?{" "}
        <Link
          href="/signup"
          className="font-semibold text-navy underline underline-offset-4 hover:text-accent-dark"
        >
          Create an account
        </Link>
      </p>
      <div className="mt-8">
        <AuthForm mode="login" />
      </div>
    </AuthShell>
  );
}
