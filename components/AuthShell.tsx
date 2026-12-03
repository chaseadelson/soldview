import { platformConfig } from "@/lib/config";

/**
 * Big Type × Minimal shell for /login and /signup.
 *
 * SOLDVIEW is set huge and cropped at both edges like a magazine
 * masthead, the tagline lands as a bold design element, and the form
 * below sits in a single quiet column — no card, no shadow, just space.
 * Presentation only: all auth behaviour lives in components/AuthForm.
 */
export default function AuthShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden">
      {/* Masthead — deliberately wider than the viewport, cropped by the
          page edges. Decorative: the wordmark is already in the header. */}
      <div aria-hidden className="select-none px-2 pt-10 sm:pt-14">
        <p className="whitespace-nowrap text-center text-[clamp(6rem,21vw,15rem)] font-extrabold leading-[0.82] tracking-[-0.02em] text-navy">
          {platformConfig.brand.name}
        </p>
      </div>

      <div className="mx-auto max-w-md px-4 pb-20 pt-10 sm:pt-14">
        {/* Tagline as the design element — the page's one accent moment
            is "You Sell." */}
        <p className="text-4xl font-extrabold leading-[1.05] tracking-tight text-navy sm:text-5xl">
          We Post.
          <br />
          <span className="text-accent">You Sell.</span>
        </p>

        <div className="mt-12">{children}</div>
      </div>
    </div>
  );
}
