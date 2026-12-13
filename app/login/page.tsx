import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import AuthShell from "@/components/AuthShell";

/** Only same-origin paths may be a post-login return target. */
function sanitizeNext(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : undefined;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = sanitizeNext((await searchParams).next);
  return (
    <AuthShell>
      <h1 className="text-xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-sm text-forest/60">
        Log in to your Soldview account. New here?{" "}
        <Link
          href="/signup"
          className="font-semibold text-forest underline underline-offset-4 hover:text-accent-dark"
        >
          Create an account
        </Link>
      </p>
      <div className="mt-8">
        <AuthForm mode="login" next={next} />
      </div>
    </AuthShell>
  );
}
