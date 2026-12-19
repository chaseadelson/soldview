"use client";
// Log in screen. You pass `onLogin`, which does the real sign-in with whatever
// auth you use now. Return an error message string to show it, or nothing on success.
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";
import SplashIntro from "./SplashIntro";

type Props = {
  onLogin: (email: string, password: string) => Promise<string | void>;
  signupHref?: string;
  forgotHref?: string;
  intro?: boolean; // play the opening animation (off by default; the Welcome screen plays it)
};

export default function LoginScreen({ onLogin, signupHref = "/signup", forgotHref = "/reset-password", intro = false }: Props) {
  const logoRef = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const err = await onLogin(email.trim(), password);
      if (err) setError(err);
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.page}>
      <main className={s.main}>
        <div className={s.brand}>
          <div ref={logoRef} style={{ lineHeight: 0 }}><AppIcon size={76} /></div>
          <h1 className={s.wordmark}>Soldview</h1>
        </div>

        <form className={s.form} onSubmit={submit} noValidate>
          {error && <p className={s.error} role="alert">{error}</p>}
          <label>
            <span className={s.srOnly}>Email</span>
            <input className={s.input} type="email" autoComplete="email" placeholder="Email"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            <span className={s.srOnly}>Password</span>
            <input className={s.input} type="password" autoComplete="current-password" placeholder="Password"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button className={s.primary} type="submit" disabled={busy || !email || !password}>
            {busy ? "Logging in…" : "Log in"}
          </button>
          <Link href={forgotHref} className={s.textLink}>Forgot password?</Link>
        </form>
      </main>

      {intro && <SplashIntro targetRef={logoRef} />}

      <footer className={s.footer}>
        <Link href={signupHref} className={s.outline}>Create new account</Link>
        <p className={s.tagline}>We post. You sell.</p>
      </footer>
    </div>
  );
}
