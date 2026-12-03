/**
 * lib/roles.ts — shared role constants. Dependency-free on purpose:
 * both server code (lib/auth.ts) and client components (AuthForm) use
 * these, so nothing server-only (next/headers etc.) can leak into the
 * browser bundle from here.
 */

export type UserRole = "agent" | "installer" | "admin";

export const roleHome: Record<UserRole, string> = {
  agent: "/agent",
  installer: "/installer",
  admin: "/admin",
};

export function isUserRole(value: unknown): value is UserRole {
  return value === "agent" || value === "installer" || value === "admin";
}
