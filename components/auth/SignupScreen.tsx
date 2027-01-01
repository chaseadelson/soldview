"use client";
// Sign up screen — the green "Create your account" design from the
// owner's mock (2026-12-31): after picking a plan on /join, this is
// the form screen. The role arrives preselected from the plan step
// (defaultRole); there is no role switch here anymore — "Change"
// goes back to /join to re-pick. You pass `onSignup`, which creates
// the account with whatever auth you use now. Return an error
// message string to show it, or nothing on success.
import Link from "next/link";
import { useState, type FormEvent } from "react";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";

export type Role = "agent" | "installer";
export type SignupData = { role: Role; fullName: string; email: string; phone: string; password: string };

type Props = {
  onSignup: (data: SignupData) => Promise<string | void>;
  loginHref?: string;
  defaultRole?: Role;
  // Shown under the button; change when your pricing is final.
  // An empty line for a role hides the prices (signed-in visitors).
  priceLine?: Record<Role, string>;
};

const DEFAULT_PRICES: Record<Role, string> = {
  agent: "Agents $29/mo · founding members save 20%.",
  installer: "Installers $49/mo · founding members save 20%.",
};

const PLAN_PRICE: Record<Role, number> = { agent: 29, installer: 49 };
const PLAN_LABEL: Record<Role, string> = { agent: "Agent", installer: "Installer" };

export default function SignupScreen({ onSignup, loginHref = "/login", defaultRole = "agent", priceLine = DEFAULT_PRICES }: Props) {
  const [role] = useState<Role>(defaultRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const err = await onSignup({ role, fullName: fullName.trim(), email: email.trim(), phone: phone.trim(), password });
      if (err) setError(err);
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const ready = fullName && email && phone && password && !busy;
  const pricesHidden = priceLine[role] === "";

  return (
    <div className={s.signupPage}>
      <div className={s.suInner}>
        <div className={s.suTop}>
          <Link href="/join" className={s.suBack} aria-label="Back to plans">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M20 12H5m0 0 6-6m-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <div className={s.suLockup}>
            <span className={s.suTile}><AppIcon size={30} /></span>
            <span className={s.suWordmark}>Soldview</span>
          </div>
        </div>

        <h1 className={s.suHeadline}>Create your account</h1>

        <div className={s.suMember}>
          <span>
            {PLAN_LABEL[role]} membership{pricesHidden ? "" : <> · ${PLAN_PRICE[role]}/mo</>}
          </span>
          <Link href={`/join?role=${role}`} className={s.suChange}>Change</Link>
        </div>

        <form onSubmit={submit} noValidate>
          {error && <p className={s.suError} role="alert">{error}</p>}

          <label className={s.suField}>
            <span className={s.suLabel}>Full name</span>
            <input className={s.suInput} autoComplete="name"
              value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </label>
          <label className={s.suField}>
            <span className={s.suLabel}>Email</span>
            <input className={s.suInput} type="email" autoComplete="email"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className={s.suField}>
            <span className={s.suLabel}>Phone</span>
            <input className={s.suInput} type="tel" autoComplete="tel"
              value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </label>
          <label className={s.suField}>
            <span className={s.suLabel}>Password</span>
            <span className={s.suPasswordWrap}>
              <input className={s.suInput} type={showPassword ? "text" : "password"} autoComplete="new-password"
                value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className={s.suEye} onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
                  {showPassword && <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
                </svg>
              </button>
            </span>
          </label>

          <button className={s.suSubmit} type="submit" disabled={!ready}>
            {busy ? "Creating account…" : "Create account"}
          </button>
          <p className={s.suFine}>
            {!pricesHidden && <>Founding members save 20%.<br /></>}
            Nothing is charged today.
          </p>
        </form>

        <p className={s.suLogin}>
          Have an account? <Link href={loginHref}>Log in</Link>
        </p>
      </div>
    </div>
  );
}
