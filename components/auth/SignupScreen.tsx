"use client";
// Sign up screen with the Agent / Installer switch. You pass `onSignup`, which
// creates the account with whatever auth you use now. Return an error message
// string to show it, or nothing on success.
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
  priceLine?: Record<Role, string>;
};

const DEFAULT_PRICES: Record<Role, string> = {
  agent: "Agents $29/mo · founding members save 20%.",
  installer: "Installers $49/mo · founding members save 20%.",
};

export default function SignupScreen({ onSignup, loginHref = "/login", defaultRole = "agent", priceLine = DEFAULT_PRICES }: Props) {
  const [role, setRole] = useState<Role>(defaultRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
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

  const ready = fullName && email && password && !busy;

  return (
    <div className={s.page}>
      <main className={s.main} style={{ gap: 22 }}>
        <div className={s.brand} style={{ gap: 10 }}>
          <AppIcon size={56} />
          <h1 className={s.heading}>Join <em>Soldview</em></h1>
        </div>

        <form className={s.form} onSubmit={submit} noValidate>
          <fieldset className={s.roles}>
            <legend className={s.srOnly}>I am a</legend>
            {(["agent", "installer"] as const).map((r) => (
              <button key={r} type="button" className={`${s.role} ${role === r ? s.roleOn : ""}`}
                aria-pressed={role === r} onClick={() => setRole(r)}>
                {r === "agent" ? "Agent" : "Installer"}
              </button>
            ))}
          </fieldset>

          {error && <p className={s.error} role="alert">{error}</p>}

          <label>
            <span className={s.srOnly}>Full name</span>
            <input className={s.input} autoComplete="name" placeholder="Full name"
              value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </label>
          <label>
            <span className={s.srOnly}>Email</span>
            <input className={s.input} type="email" autoComplete="email" placeholder="Email"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            <span className={s.srOnly}>Phone (optional)</span>
            <input className={s.input} type="tel" autoComplete="tel" placeholder="Phone (optional)"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label>
            <span className={s.srOnly}>Password</span>
            <input className={s.input} type="password" autoComplete="new-password" placeholder="Password"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          <button className={s.primary} type="submit" disabled={!ready}>
            {busy ? "Creating account…" : "Create account"}
          </button>
          <p className={s.fine}>{priceLine[role]}<br />Nothing is charged today.</p>
        </form>
      </main>

      <footer className={s.footer}>
        <p style={{ margin: 0 }}>Have an account? <Link href={loginHref} style={{ fontWeight: 600, color: "inherit" }}>Log in</Link></p>
      </footer>
    </div>
  );
}
