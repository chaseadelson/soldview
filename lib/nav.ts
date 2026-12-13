/**
 * lib/nav.ts — dashboard navigation for both roles.
 *
 * Every item here MUST land on a working page (Chase's field rule,
 * 2026-12-03: no dead nav). The v3.0 mockups split the bottom nav by
 * role: Installer = Home, Routes, Inventory, Profile; Agent = Home,
 * Orders, Signs, Profile. "Signs" is the agent's signs-currently-out
 * view (/agent/signs). The installer Jobs page still exists and is
 * reached from job rows and the job page's back link — it simply
 * isn't a top-level tab in the new chrome. The agent "Explore" item
 * (the marketplace directory) was retired in v2.9: installer
 * suggestions live inside the order flow now.
 */

import {
  Boxes,
  ClipboardList,
  Home,
  Map,
  Signpost,
  User,
} from "lucide-react";
import type { NavItem } from "@/components/DashboardShell";

export const installerNav: NavItem[] = [
  { label: "Home", href: "/installer", icon: Home },
  { label: "Routes", href: "/installer/routes", icon: Map },
  { label: "Inventory", href: "/installer/inventory", icon: Boxes },
  { label: "Profile", href: "/installer/settings", icon: User },
];

export const agentNav: NavItem[] = [
  { label: "Home", href: "/agent", icon: Home },
  { label: "Orders", href: "/agent/orders", icon: ClipboardList },
  { label: "Signs", href: "/agent/signs", icon: Signpost },
  { label: "Profile", href: "/agent/settings", icon: User },
];
