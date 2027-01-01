"use client";
// Hides the site chrome (header, demo banner, footer) on routes that
// are full-screen app screens. /welcome is the app's front door: it
// renders edge-to-edge as one fixed screen with no site header or
// footer (owner's mock, 2026-12-30). Every other route gets the
// normal chrome, unchanged.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const BARE_ROUTES = new Set(["/welcome", "/join", "/signup"]);

export default function ChromeGate({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  if (pathname && BARE_ROUTES.has(pathname)) return <>{children}</>;
  return (
    <>
      {header}
      {children}
      {footer}
    </>
  );
}
