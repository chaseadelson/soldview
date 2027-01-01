"use client";
// Join screen (owner's mocks, 2026-12-31): the plan step between
// the welcome screen and the sign-up form — no headline (owner cut
// it), just the price card. The Agent / Installer
// switch flips the price card, and "Join as an agent / installer"
// carries the chosen role into /signup, which opens with that role
// already selected. Nothing is charged today — the card states the
// subscription price the account will carry (same numbers the
// sign-up screen shows).
import Link from "next/link";
import { useState } from "react";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";
import type { Role } from "./SignupScreen";

type Plan = {
  price: number;
  bullets: string[];
  note: string;
  cta: string;
};

const PLANS: Record<Role, Plan> = {
  agent: {
    price: 29,
    bullets: ["Book sign services", "Manage listings", "Photo confirmation"],
    note: "Service fees billed separately.",
    cta: "Join as an agent",
  },
  installer: {
    price: 49,
    bullets: ["Find new jobs", "Manage your routes", "Track sign inventory"],
    note: "Monthly installer membership.",
    cta: "Join as an installer",
  },
};

function Check() {
  return (
    <span className={s.joinCheck} aria-hidden>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
        <path d="M3 8.5 6.5 12 13 4.5" stroke="#063626" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default function JoinScreen({ defaultRole = "agent" }: { defaultRole?: Role }) {
  const [role, setRole] = useState<Role>(defaultRole);
  const plan = PLANS[role];

  return (
    <div className={`${s.welcomePage} ${s.joinPage}`}>
      <div className={s.joinInner}>
        <div className={s.welcomeTopRow}>
          <div style={{ lineHeight: 0 }}>
            <AppIcon size={40} variant="cream" />
          </div>
          <span className={s.welcomeWordmarkSans}>Soldview</span>
        </div>

        <div className={s.joinSpacerTop} />

        <div className={s.joinCard}>
          <div className={s.joinToggle} role="group" aria-label="I am a">
            {(["agent", "installer"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`${s.joinToggleBtn} ${role === r ? s.joinToggleOn : ""}`}
                aria-pressed={role === r}
                onClick={() => setRole(r)}
              >
                {r === "agent" ? "Agent" : "Installer"}
              </button>
            ))}
          </div>

          <p className={s.joinPrice}>
            <span className={s.joinPriceNum}>${plan.price}</span>
            <span className={s.joinPricePer}>/ month</span>
          </p>

          <ul className={s.joinBullets}>
            {plan.bullets.map((b) => (
              <li key={b}>
                <Check />
                {b}
              </li>
            ))}
          </ul>

          <div className={s.joinDivider} />
          <p className={s.joinNote}>{plan.note}</p>
        </div>

        <div className={s.welcomeActionsGreen}>
          <Link href={`/signup?role=${role}`} className={s.primaryCream}>
            {plan.cta}
          </Link>
        </div>

        <p className={s.joinBack}>
          <Link href="/welcome">‹ Back</Link>
          <span aria-hidden>·</span>
          <Link href="/login">Log in</Link>
        </p>
        <div className={s.joinSpacerBottom} />
      </div>
    </div>
  );
}
