import Logo from "@/components/Logo";

/**
 * Minimal shell for /login and /signup.
 *
 * Just the Soldview logo — the sign-post mark + serif wordmark
 * lockup (components/Logo), scaled up and centered above the form
 * with generous space around it. Nothing else competes with the
 * form. Presentation only: all auth behaviour lives in
 * components/AuthForm.
 */
export default function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md px-4 pb-20 pt-14 sm:pt-20">
      <div className="flex items-center justify-center">
        <Logo markClassName="h-14 w-14" wordmarkClassName="text-[3rem]" />
      </div>

      <div className="mt-14">{children}</div>
    </div>
  );
}
