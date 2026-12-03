import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-navy/70">
        Log in to your Taresic account. New here?{" "}
        <Link href="/signup" className="font-semibold text-accent-dark underline">
          Create an account
        </Link>
      </p>
      <div className="mt-6 rounded-xl bg-card p-6 shadow-sm ring-1 ring-navy/5">
        <AuthForm mode="login" />
      </div>
    </div>
  );
}
