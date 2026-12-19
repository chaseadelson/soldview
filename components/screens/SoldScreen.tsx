// Full-screen "Sold." moment, shown after the agent taps Mark as sold.
"use client";
import Link from "next/link";
import s from "./sv.module.css";
import { ArrowIcon, CloseIcon, ShareIcon } from "./icons";

const RAYS =
  "M300 300 L300 4 A296 296 0 0 1 376.6 14.1 Z M300 300 L448 43.7 A296 296 0 0 1 509.3 90.7 Z " +
  "M300 300 L556.3 152 A296 296 0 0 1 585.9 223.4 Z M300 300 L596 300 A296 296 0 0 1 585.9 376.6 Z " +
  "M300 300 L556.3 448 A296 296 0 0 1 509.3 509.3 Z M300 300 L448 556.3 A296 296 0 0 1 376.6 585.9 Z " +
  "M300 300 L300 596 A296 296 0 0 1 223.4 585.9 Z M300 300 L152 556.3 A296 296 0 0 1 90.7 509.3 Z " +
  "M300 300 L43.7 448 A296 296 0 0 1 14.1 376.6 Z M300 300 L4 300 A296 296 0 0 1 14.1 223.4 Z " +
  "M300 300 L43.7 152 A296 296 0 0 1 90.7 90.7 Z M300 300 L152 43.7 A296 296 0 0 1 223.4 14.1 Z";

const CONFETTI = [
  { left: "10%", top: 90, w: 10, h: 18, c: "#F2C9A8", r: 30, d: 0 },
  { left: "28%", top: 160, w: 8, h: 8, c: "#1D4634", r: 0, d: 0.1, round: true },
  { left: "77%", top: 110, w: 10, h: 16, c: "#FAF7F0", r: -20, d: 0.2 },
  { left: "87%", top: 220, w: 8, h: 14, c: "#1D4634", r: 50, d: 0.05 },
  { left: "15%", top: 260, w: 8, h: 8, c: "#FAF7F0", r: 0, d: 0.25, round: true },
  { left: "64%", top: 60, w: 7, h: 12, c: "#F2C9A8", r: -60, d: 0.15 },
];

type Props = {
  address: string;
  closeHref?: string;
  rider?: { href: string; subtitle?: string }; // subtitle e.g. "Same installer · tomorrow · $25"
  onShare?: () => void;
  removalAfterClosing?: boolean;
  onRemovalChange?: (checked: boolean) => void;
};

export default function SoldScreen({
  address, closeHref = "/agent/signs", rider, onShare, removalAfterClosing, onRemovalChange,
}: Props) {
  return (
    <div className={s.soldScreen}>
      <svg className={s.soldRays} viewBox="0 0 600 600" aria-hidden="true">
        <path d={RAYS} fill="#FAF7F0" />
      </svg>
      {CONFETTI.map((p, i) => (
        <span
          key={i}
          className={s.confetti}
          aria-hidden="true"
          style={{
            left: p.left, top: p.top, width: p.w, height: p.h, background: p.c,
            borderRadius: p.round ? "50%" : 2, transform: `rotate(${p.r}deg)`, animationDelay: `${p.d}s`,
          }}
        />
      ))}

      <Link href={closeHref} aria-label="Close" className={s.closeBtn}><CloseIcon /></Link>

      <div className={s.soldHero}>
        <p className={s.soldAddress}>{address}</p>
        <h1 className={s.soldWord}>Sold.</h1>
        <p className={s.soldLine}>Nice work. Let&apos;s tell the street.</p>
      </div>

      <div className={s.soldSheet}>
        {rider && (
          <Link href={rider.href} className={s.actionCardDark}>
            <span className={s.soldBadge}>SOLD</span>
            <span className={s.actionText}>
              <span className={s.actionTitle}>Add the SOLD rider</span>
              {rider.subtitle && <span className={s.actionSub}>{rider.subtitle}</span>}
            </span>
            <ArrowIcon />
          </Link>
        )}
        {onShare && (
          <button type="button" className={s.actionCard} onClick={onShare}>
            <span className={s.actionIcon}><ShareIcon /></span>
            <span className={s.actionText}>
              <span className={s.actionTitle}>Send your seller the photo</span>
              <span className={s.actionSub}>A branded page with the SOLD sign</span>
            </span>
          </button>
        )}
        {onRemovalChange && (
          <label className={s.check}>
            <input
              type="checkbox"
              checked={!!removalAfterClosing}
              onChange={(e) => onRemovalChange(e.target.checked)}
            />
            <span>Book the removal for after closing</span>
          </label>
        )}
      </div>
    </div>
  );
}
