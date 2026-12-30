// First screen of the app: design A from the owner's mocks
// (2026-12-30) — deep green, top-left tile + wordmark, the bold sans
// headline "Real estate signs, simplified.", his subtext, the
// isometric house-and-sign artwork cropped from the mock itself, and
// Create account / Log in. One fixed screen: no scrolling, no site
// chrome, everything fits at once.
import Link from "next/link";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";

type Props = {
  signupHref?: string;
  loginHref?: string;
};

export default function WelcomeScreen({ signupHref = "/signup", loginHref = "/login" }: Props) {
  return (
    <div className={s.welcomePage}>
      <div className={s.welcomeInnerA}>
        <div className={s.welcomeTopRow}>
          <AppIcon size={40} variant="cream" />
          <span className={s.welcomeWordmarkSans}>Soldview</span>
        </div>
        <h1 className={s.welcomeHeadlineSans}>
          Real estate
          <br />
          signs,
          <br />
          simplified.
        </h1>
        <p className={s.welcomeSubA}>
          We install, remove and service real estate signs, with photo proof on every job.
        </p>
        <div className={s.welcomeArtA}>
          {/* Artwork generated at build time from the owner's mock —
              see scripts/generate-welcome-art.mjs. Plain <img> on
              purpose: a static public asset, no optimizer needed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/welcome-art.jpg" alt="" />
        </div>
        <div className={s.welcomeActionsGreen}>
          <Link href={signupHref} className={s.primaryCream}>
            Create account
          </Link>
          <Link href={loginHref} className={s.outlineCream}>
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
