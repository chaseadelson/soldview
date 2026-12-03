/**
 * lib/stripe.ts — STRIPE STUBS ONLY. NOT CONNECTED.
 *
 * ⚠️ Stripe is not integrated. These are placeholder functions that mark
 * exactly where Billing (subscriptions) and Connect (installer payouts)
 * will plug in during the payments step of Phase 2.
 *
 * Turning this on requires:
 *   1. Chase creating a Stripe account under his own name/business, and
 *   2. Chase's explicit approval to enable paid services, and
 *   3. STRIPE_SECRET_KEY etc. set in the environment (see .env.example).
 *
 * Never put a real Stripe key in this file. Never call the real Stripe API
 * from here until the steps above are done.
 */

export interface StripeStubResult {
  connected: false;
  reason: string;
}

const NOT_CONNECTED: StripeStubResult = {
  connected: false,
  reason:
    "Stripe is not connected yet — requires Chase's Stripe account and approval.",
};

/**
 * TODO(stripe): Create a Stripe Billing Checkout session for a platform
 * subscription (agent $29/mo or installer $49/mo — prices come from the
 * settings table, never hard-coded here).
 */
export async function createSubscriptionCheckout(_params: {
  userId: string;
  plan: "agent" | "installer";
}): Promise<StripeStubResult> {
  // TODO(stripe): import Stripe from "stripe"; create checkout session with
  // the price ID mapped from settings; return { connected: true, url }.
  return NOT_CONNECTED;
}

/**
 * TODO(stripe): Start Stripe Connect onboarding for an installer so job
 * payments can be split and paid out to them.
 */
export async function createConnectOnboardingLink(_params: {
  installerId: string;
}): Promise<StripeStubResult> {
  // TODO(stripe): create a Connect Express account + account link.
  return NOT_CONNECTED;
}

/**
 * TODO(stripe): Create a job payment (agent → platform → installer payout)
 * once Connect is live. Per-job platform fee comes from settings
 * (per_job_fee_cents — $0 at launch).
 */
export async function createJobPayment(_params: {
  jobId: string;
  amountCents: number;
}): Promise<StripeStubResult> {
  // TODO(stripe): PaymentIntent with transfer_data to the installer's
  // connected account and application_fee_amount from settings.
  return NOT_CONNECTED;
}

/** TODO(stripe): Verify + handle Stripe webhooks (checkout.session.completed,
 *  invoice.paid, account.updated, charge.dispute.created, …) in a route
 *  handler at app/api/stripe/webhook/route.ts — to be created with the
 *  payments step. */
export const STRIPE_WEBHOOK_TODO =
  "Webhook handler not implemented — part of the payments step, requires STRIPE_WEBHOOK_SECRET.";
