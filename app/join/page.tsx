import { redirect } from "next/navigation";
import JoinScreen from "@/components/auth/JoinScreen";
import type { Role } from "@/components/auth/SignupScreen";
import { getCurrentRole, roleHome } from "@/lib/auth";

/**
 * /join — the plan step (owner's mock, 2026-12-31): "Make Soldview
 * yours", the Agent / Installer switch with the subscription price
 * card, then on to /signup with the chosen role preselected. Like
 * /welcome it is a full-screen app screen (ChromeGate hides the
 * site chrome here) and signed-in users never see it — they go
 * straight to their role dashboard (v3.1 rule). `?role=installer`
 * deep-links the switch to the installer card.
 */
export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const role = await getCurrentRole();
  if (role) redirect(roleHome[role]);
  const { role: requested } = await searchParams;
  const defaultRole: Role = requested === "installer" ? "installer" : "agent";
  return <JoinScreen defaultRole={defaultRole} />;
}
