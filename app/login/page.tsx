import LoginClient from "@/components/auth/LoginClient";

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
  return <LoginClient next={next} />;
}
