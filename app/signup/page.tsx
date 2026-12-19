import SignupClient from "@/components/auth/SignupClient";
import { createServerClient } from "@/lib/supabase/server";

export default async function SignupPage() {
  // No subscription marketing for signed-in users (v2.9): when a
  // session exists, the signup screen's price lines are blanked
  // (its "nothing is charged today" fine print still shows).
  const supabase = await createServerClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  return <SignupClient hidePrices={!!user} />;
}
