import { redirect } from "next/navigation";
import WelcomeScreen from "@/components/auth/WelcomeScreen";
import { getCurrentRole, roleHome } from "@/lib/auth";

/**
 * /welcome — the app start screen (the PWA manifest's start_url
 * points here): one fixed full-screen screen in the owner's
 * design A (2026-12-30) — deep green, "Real estate signs,
 * simplified.", the isometric house artwork, Create account /
 * Log in, no site chrome, no scrolling. The opening sign motion
 * plays over it once per app load. Signed-in users never see
 * it — same v3.1 rule as `/`: with a profile role, go straight to
 * that role's dashboard. The signed-out web homepage (`/`) keeps the
 * hero; this screen is the app's front door, not the website's.
 */
export default async function WelcomePage() {
  const role = await getCurrentRole();
  if (role) redirect(roleHome[role]);
  return <WelcomeScreen />;
}
