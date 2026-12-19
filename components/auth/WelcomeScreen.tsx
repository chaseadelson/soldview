"use client";
// First screen of the app: plays the splash intro, then shows the logo,
// tagline and two choices, Create account and Log in.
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

  return (
    <div className={s.page}>
      <main className={s.main} style={{ justifyContent: "flex-start", paddingTop: "22vh", textAlign: "center" }}>
        <div className={s.brand}>
          <div ref={logoRef} style={{ lineHeight: 0 }}><AppIcon size={76} /></div>
          <p className={s.wordmark}>Soldview</p>
        </div>
        <div className={playing ? s.fadeUp : undefined}>
          <h1 className={s.welcomeTitle}>We post.<br /><em>You sell.</em></h1>
          <p className={s.welcomeSub}>Book sign installs, removals and riders, with photo proof on every job.</p>
        </div>
      </main>

      <div className={`${s.welcomeActions} ${playing ? s.fadeUp : ""}`}>
        <Link href={signupHref} className={s.primaryLink}>Create account</Link>
        <Link href={loginHref} className={s.outline}>Log in</Link>
      </div>

      {intro && <SplashIntro targetRef={logoRef} onPlay={() => setPlaying(true)} />}
    </div>
  );
}
