import { Signpost } from "lucide-react";
import { platformConfig } from "@/lib/config";

/**
 * Minimal shell for /login and /signup.
 *
 * Just the Soldview logo — the same signpost mark + wordmark lockup as
 * the site header, at roughly 2.5× the header's size — centered above
 * the form with generous space around it. Nothing else competes with
 * the form. Presentation only: all auth behaviour lives in
 * components/AuthForm.
 */
export default function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md px-4 pb-20 pt-14 sm:pt-20">
      {/* Logo lockup — mirrors components/Header (Signpost + wordmark),
          scaled up ~2.5× and centered. */}
      <div className="flex items-center justify-center gap-3">
        <Signpost className="h-12 w-12 text-accent" aria-hidden />
        <span className="text-[2.75rem] font-extrabold leading-none tracking-[0.18em] text-navy">
          {platformConfig.brand.name}
        </span>
      </div>

      <div className="mt-14">{children}</div>
    </div>
  );
}
