import SignupClient from "@/components/auth/SignupClient";
import { createServerClient } from "@/lib/supabase/server";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  // No subscription marketing for signed-in users (v2.9): when a
  // session exists, the signup screen's price lines are blanked
  // (its "nothing is charged today" fine print still shows).
  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  // The /join plan step carries its choice in as ?role=… so the
  // form opens with that role already selected (v3.17).
  const { role } = await searchParams;
  return (
    <SignupClient
      hidePrices={!!user}
      defaultRole={role === "installer" ? "installer" : "agent"}
    />
  );
}
