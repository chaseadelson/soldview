"use client";
// Opening animation: full green screen with the cream sign, then the green
// shrinks into the logo tile on the page and the sign glides into it.
// Plays once per app load (an in-memory flag, NOT storage: an installed
// app's stored "seen" flag can outlive the session on iOS and mute the
// intro forever — that bug bit us 2026-12-30). Skipped for people with
// "reduce motion" on.
//
// Usage: give it a ref to the logo element it should land on.
//   const logoRef = useRef<HTMLDivElement>(null);
//   <div ref={logoRef}><AppIcon size={76} /></div>
//   <SplashIntro targetRef={logoRef} />
//
// Design-A variant (welcome screen): the page behind is the mock's
// deeper green and the landing tile is CREAM with a green sign, the
// inverse of the classic tile. Pass bg to match the page, fadeLanding
// to fade the overlay out instead of clipping it into the tile, and
// signEndColor to glide the sign from cream to the tile's green as
// it lands. The defaults keep the original behavior (log in screen).
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

const GREEN = "#1D4634";
const CREAM = "#FAF7F0";

// Module-level on purpose: one play per app load. A stored flag
// (sessionStorage) survives across opens in an installed iOS app,
// so the intro would never replay there.
let playedThisLoad = false;

type Props = {
  targetRef: RefObject<HTMLElement | null>;
  holdMs?: number; // how long the plain splash shows before moving
  moveMs?: number; // how long the move into the logo takes
  tileRadius?: number; // corner radius of the logo tile it lands on (AppIcon 76px = 17)
  bg?: string; // overlay color (default: brand green)
  signEndColor?: string; // glide the sign's fill to this color while landing
  fadeLanding?: boolean; // fade the overlay out instead of clipping it into the tile
  onPlay?: () => void; // called right before the animation starts (not when skipped)
  onDone?: () => void;
};

export default function SplashIntro({
  targetRef,
  holdMs = 700,
  moveMs = 900,
  tileRadius = 17,
  bg = GREEN,
  signEndColor,
  fadeLanding = false,
  onPlay,
  onDone,
}: Props) {
  const [show, setShow] = useState(true);
  const overlayRef = useRef<HTMLDivElement>(null);
  const signRef = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = targetRef.current;
    const overlay = overlayRef.current;
    const sign = signRef.current;
    if (playedThisLoad || reduce || !target || !overlay || !sign) {
      setShow(false);
      onDone?.();
      return;
    }
    playedThisLoad = true;
    onPlay?.();

    const r = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // The sign sits exactly on the target; we start it big and centered.
    sign.style.left = `${r.left}px`;
    sign.style.top = `${r.top}px`;
    sign.style.width = `${r.width}px`;
    sign.style.height = `${r.height}px`;
    const startSize = Math.min(vw, vh) * 0.3;
    const scale = startSize / r.width;
    const dx = vw / 2 - (r.left + r.width / 2);
    const dy = vh / 2 - (r.top + r.height / 2);

    const easing = "cubic-bezier(.7,0,.2,1)";
    const timing = { duration: moveMs, delay: holdMs, easing, fill: "both" as const };

    const a1 = fadeLanding
      ? overlay.animate(
          [{ opacity: "1" }, { opacity: "1", offset: 0.55 }, { opacity: "0" }],
          timing,
        )
      : overlay.animate(
          [
            { clipPath: "inset(0px 0px 0px 0px round 0px)" },
            { clipPath: `inset(${r.top}px ${vw - r.right}px ${vh - r.bottom}px ${r.left}px round ${tileRadius}px)` },
          ],
          timing,
        );
    sign.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }],
      timing,
    );
    if (signEndColor) {
      sign.querySelectorAll("rect").forEach((rect) => {
        rect.animate([{ fill: CREAM }, { fill: signEndColor }], timing);
      });
    }

    a1.finished.then(() => {
      setShow(false);
      onDone?.();
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!show) return null;

  return (
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 1000, pointerEvents: "none" }}>
      <div ref={overlayRef} style={{ position: "absolute", inset: 0, background: bg }} />
      <svg ref={signRef} viewBox="0 0 120 120" style={{ position: "fixed", transformOrigin: "50% 50%" }}>
        <rect x="27" y="22" width="11" height="78" rx="5.5" fill={CREAM} />
        <rect x="27" y="22" width="67" height="11" rx="5.5" fill={CREAM} />
        <rect x="52" y="33" width="4" height="9" fill={CREAM} />
        <rect x="80" y="33" width="4" height="9" fill={CREAM} />
        <rect x="44" y="42" width="48" height="34" rx="7" fill={CREAM} />
      </svg>
    </div>
  );
}
