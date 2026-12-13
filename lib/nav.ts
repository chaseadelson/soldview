/**
 * lib/nav.ts — dashboard navigation for both roles.
 *
 * Every item here MUST land on a working page (Chase's field rule,
 * 2026-12-03: no dead nav). Installer: Home, Jobs, Routes, Inventory,
 * Account. Agent: Home, Orders, Post job, Account — the old
 * "Messages" item pointed at a page that doesn't exist, so it became
 * the order flow until messaging is real. The agent "Explore" item
 * (the marketplace directory) was retired in v2.9: installer
 * suggestions live inside the order flow now.
 */

import {
  Boxes,
  ClipboardList,
  Home,
  Map,
  PlusCircle,
  User,
} from "lucide-react";
import type { NavItem } from "@/components/DashboardShell";

export const installerNav: NavItem[] = [
  { label: "Home", href: "/installer", icon: Home },
  { label: "Jobs", href: "/installer/jobs", icon: ClipboardList },
  { label: "Routes", href: "/installer/routes", icon: Map },
  { label: "Inventory", href: "/installer/inventory", icon: Boxes },
  { label: "Account", href: "/installer/settings", icon: User },
];

export const agentNav: NavItem[] = [
  { label: "Home", href: "/agent", icon: Home },
  { label: "Orders", href: "/agent/orders", icon: ClipboardList },
  { label: "Post job", href: "/order", icon: PlusCircle },
  { label: "Account", href: "/agent/settings", icon: User },
];
