// First screen of the app: the full-screen green front door from the
// owner's mock (2026-12-30) — cream icon, wordmark, "Signs, service
// and proof.", the line-art house and sign, and Create account /
// Log in. The screen is fixed to the viewport: it never scrolls, and
// everything on it fits at once. No splash intro here — the app
// opens straight onto this screen, exactly as mocked.
import Link from "next/link";
import s from "./auth.module.css";
import AppIcon from "./AppIcon";

type Props = {
  signupHref?: string;
  loginHref?: string;
};

/** Line-art house with a for-sale sign, cream stroke on green —
 *  drawn to match the owner's welcome mock. */
function HouseArt() {
  return (
    <svg
      viewBox="0 0 360 176"
      width="100%"
      fill="none"
      stroke="#FAF7F0"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* back roof plane */}
      <path d="M112 100 L192 54 L272 100" />
      {/* house roof */}
      <path d="M164 102 L230 62 L296 102" />
      {/* house walls */}
      <path d="M180 102 V150" />
      <path d="M280 102 V150" />
      {/* window with divider */}
      <rect x="213" y="111" width="37" height="31" />
      <path d="M231.5 111 V142" />
      {/* sign post */}
      <path d="M79 64 V160" />
      <path d="M56 73 H121" />
      <path d="M71 73 V84" />
      <path d="M105 73 V84" />
      <rect x="63" y="84" width="50" height="33" rx="3" />
      {/* bushes */}
      <path d="M132 150 a11 10 0 0 1 9-13 a13 11 0 0 1 21-3 a12 10 0 0 1 15 5 a10 9 0 0 1 3 11" />
      <path d="M272 150 a11 10 0 0 1 9-13 a13 11 0 0 1 21-3 a12 10 0 0 1 15 5 a10 9 0 0 1 3 11" />
      {/* ground line */}
      <path d="M6 150 H354" />
    </svg>
  );
}

export default function WelcomeScreen({ signupHref = "/signup", loginHref = "/login" }: Props) {
  return (
    <div className={s.welcomePage}>
      <div className={s.welcomeInner}>
        <div style={{ lineHeight: 0 }}>
          <AppIcon size={92} variant="cream" />
        </div>
        <p className={s.welcomeWordmark}>Soldview</p>
        <h1 className={s.welcomeHeadline}>
          Signs, service
          <br />
          and proof.
        </h1>
        <p className={s.welcomeSubGreen}>
          We install, remove and service real estate signs, with photo proof on every job.
        </p>
        <div className={s.welcomeArt}>
          <HouseArt />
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
