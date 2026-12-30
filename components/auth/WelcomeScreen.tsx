"use client";
// First screen of the app: design A from the owner's mocks
// (2026-12-30) — deep green, top-left tile + wordmark, the bold sans
// headline "Real estate signs, simplified.", his subtext, the
// isometric house-and-sign artwork cropped from the mock itself, and
// Create account / Log in. One fixed screen: no scrolling, no site
// chrome, everything fits at once. The opening motion plays on top:
// the cream sign starts big on the mock's green, then glides up into
// the top-left tile (turning green as it lands) while the rest of
// the screen fades up. Once per session.
import Link from "next/link";
import { useRef, useState } from "react";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";
import SplashIntro from "./SplashIntro";

type Props = {
  signupHref?: string;
  loginHref?: string;
  intro?: boolean;
};

export default function WelcomeScreen({ signupHref = "/signup", loginHref = "/login", intro = true }: Props) {
  const logoRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false); // true only when the splash actually plays
  const fade = playing ? s.fadeUp : undefined;

  return (
    <div className={s.welcomePage}>
      <div className={s.welcomeInnerA}>
        <div className={s.welcomeTopRow}>
          <div ref={logoRef} style={{ lineHeight: 0 }}>
            <AppIcon size={40} variant="cream" />
          </div>
          <span className={`${s.welcomeWordmarkSans} ${fade ?? ""}`}>Soldview</span>
        </div>
        <h1 className={`${s.welcomeHeadlineSans} ${fade ?? ""}`}>
          Real estate
          <br />
          signs,
          <br />
          simplified.
        </h1>
        <p className={`${s.welcomeSubA} ${fade ?? ""}`}>
          We install, remove and service real estate signs, with photo proof on every job.
        </p>
        <div className={`${s.welcomeArtA} ${fade ?? ""}`}>
          {/* Artwork generated at build time from the owner's mock —
              see scripts/generate-welcome-art.mjs. Plain <img> on
              purpose: a static public asset, no optimizer needed. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/welcome-art.jpg" alt="" />
        </div>
        <div className={`${s.welcomeActionsGreen} ${fade ?? ""}`}>
          <Link href={signupHref} className={s.primaryCream}>
            Create account
          </Link>
          <Link href={loginHref} className={s.outlineCream}>
            Log in
          </Link>
        </div>
      </div>

      {intro && (
        <SplashIntro
          targetRef={logoRef}
          bg="#063626"
          signEndColor="#1D4634"
          fadeLanding
          onPlay={() => setPlaying(true)}
        />
      )}
    </div>
  );
}
