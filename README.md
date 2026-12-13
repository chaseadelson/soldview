# SOLDVIEW — We Post. You Sell.

The production codebase for the Soldview platform: a two-sided marketplace
for real-estate sign work. Agents browse verified local installers (reviews,
job photos, inventory, services, availability), post jobs, and get photo
confirmation on every completion. Installers build a portable storefront
profile and get booked. Both sides subscribe — agents $29/mo, installers
$49/mo (**prototype pricing, not final** — see `lib/config.ts`).

This repo is **Phase 2, step 1: the production foundation**. It grows out of
the clickable prototype (Muse Space `taresic-platform`) and follows the
plan and redesign spec in Business HQ
(`taresic-platform-plan.md`, `taresic-platform-redesign-spec-2026-12-02.md`).

## STATUS — what's real vs not yet

**Real today**
- Next.js (App Router) + TypeScript + Tailwind scaffold; `npm run build` passes.
- Brand system (v3.0): deep forest green `#1D4634` (deep band `#17402E`), sage `#DDE5D2` / `#B9CBA6`, mid green `#5B7F5E`, warm cream background `#FAF7F0`, soft border `#E3DCCB`, pale-gold warning `#F6EBC8`; Fraunces serif display for headings/wordmark, Inter for UI. Sign-post logo mark drawn as inline SVG (`components/Logo.tsx`).
- Full database schema as a Supabase migration (profiles, installer/agent
  profiles, jobs with the 11-state lifecycle, job timeline events, assets +
  movements, reviews, subscriptions, settings, feature flags) with draft
  row-level-security policies.
- Pages: landing with config-driven pricing, `/login`, `/signup`,
  `/marketplace`, `/order` (5-step guided flow), and `/agent`, `/installer`,
  `/admin` dashboard shells with the spec's navigation.
- Demo mode: with no Supabase keys set, the app runs on clearly-labeled seed
  data (`lib/seed.ts`) and says so in a site-wide banner.
- Supabase client/server helpers (`lib/supabase/`) that read keys from env
  and degrade gracefully when unset.

**Not yet (by design — later steps)**
- Live auth (wired 2026-12-02): the Supabase project is live and the app
  is connected. Middleware refreshes the auth session on every request
  (`middleware.ts` + `lib/supabase/middleware.ts`); login routes each
  user to their role dashboard (agent/installer/admin, guarded by
  `lib/auth.ts`); signup passes name/role/phone as auth metadata.
  Migration `20261202000002_profiles_on_signup.sql` (the trigger that
  creates the `profiles` row plus agent/installer stub on every signup)
  WAS applied by Chase on 2026-12-02.
- Live data (wired 2026-12-03, `lib/data.ts`): with Supabase configured,
  the marketplace reads installer_profiles + profiles + review aggregates,
  the dashboards read the signed-in user's own jobs/profile/assets (admin:
  platform aggregates), and pricing reads the `settings` table — each with
  the config/seed fallback when a read returns nothing. Because the draft
  RLS is authenticated-only, anonymous visitors still see the labelled seed
  marketplace, and live dashboards show honest empty states ("No jobs
  yet") instead of demo numbers.
- Tier 1 transactional core (built 2026-12-03): the /order flow inserts
  real `jobs` + `job_events` rows (live installer picker, open board or
  directed); /jobs/[id] renders a job with its timeline, photo proof and
  a proof-of-service receipt; status changes run through the
  `advance_job()` database function; installers and agents edit their
  own profiles/storefronts (/installer/settings, /agent/settings);
  sign-out and password reset are wired.
  TWO MANUAL STEPS REMAIN — Chase pastes these into the Supabase SQL
  Editor, in order:
  1. `supabase/migrations/20261202000003_job_photos_storage.sql` —
     the private `job-photos` storage bucket + party-only policies.
  2. `supabase/migrations/20261202000004_rls_hardening.sql` —
     RLS hardening (profiles privacy, `public_profiles` view, narrow
     job-update policies + guard trigger) and the `advance_job()`
     lifecycle function. Until it is applied, lifecycle action buttons
     report that the step is pending; job creation and photo uploads
     already work under the draft policies.
- Field-flow update (built 2026-12-03, from Chase's field feedback):
  the app is installable (PWA manifest + brand icons, standalone on
  iOS); the installer flow is **Accept → En route → job photo →
  complete** — one photo per job (installations ask only for the
  "Before photo", removals only the "After photo"), and uploading it
  finishes the job via `advance_job()`; the agent keeps live status,
  the photo, and Report-a-problem. An advisory AI photo check
  (`app/api/photo-check`, vision model) runs when `OPENAI_API_KEY` is
  set and shows a badge on the job — it never gates completion.
  Dashboard nav is fully real: /installer/jobs, /installer/routes
  (day plan with Apple Maps links), /installer/inventory (asset CRUD
  + movement history), /agent/orders. ONE MANUAL STEP REMAINS —
  Chase pastes `supabase/migrations/20261202000005_photo_completion.sql`
  into the SQL Editor (photo-completion transitions + photo_ai_*
  columns); until then, lifecycle buttons work as before but photo
  completion reports the step as pending.
- Payments: `lib/stripe.ts` contains TODO-marked stubs only. Stripe Billing
  + Connect turn on only after Chase creates a Stripe account and approves
  it — Hubert will walk him through it. No real keys exist anywhere in
  this repo.
- Photo upload (Soldview Track) is built (Tier 1, above) and activates
  when migration …00003 is applied. Messaging, maps (Soldview Live), QR
  asset scanning, route optimization, Soldview Business, Soldview
  Intelligence — Phase 2 later steps and Phases 3–4, per the spec.

## Architecture

```
app/            Routes (App Router): /, /login, /signup, /marketplace,
                /order, /jobs/[id], /agent (+settings), /installer
                (+settings), /admin, /reset-password, /auth/callback
components/     Header, SignOutButton, DemoBanner/Badge, AuthShell,
                AuthForm, InstallerCard, MarketplaceClient, OrderFlow,
                DashboardShell, JobActions, JobPhotos, ReviewForm,
                AvailabilityToggle, Installer/AgentSettingsForm
lib/
  config.ts     Pricing, coverage, services, statuses — mirrors the
                `settings` table; single source of truth for the UI
  seed.ts       Demo data (installer #1 = Chase / Soldview, real facts;
                installers 2–5 are fictional demo profiles)
  supabase/     Browser + server clients (env-driven, demo-mode safe)
  stripe.ts     Stubbed Billing/Connect functions — NOT connected
supabase/
  migrations/   SQL schema + settings/feature-flag seeds + draft RLS
```

Stack (per spec §15): Next.js + TypeScript, Supabase (PostgreSQL, Auth,
Storage, Realtime), Tailwind, Lucide. Planned: Stripe Billing/Connect,
Google Maps, Resend, Sentry, Vercel hosting.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000 — demo mode out of the box
npm run build      # production build check
```

## Chase's setup steps (when ready — free tiers)

1. **Supabase (database + accounts)**
   - Create a free project at supabase.com.
   - Run the migration: Supabase dashboard → SQL Editor → paste
     `supabase/migrations/20261202000001_initial_schema.sql` → Run
     (or `supabase db push` with the CLI).
   - Copy `.env.example` to `.env.local` and fill in
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
     `SUPABASE_SERVICE_ROLE_KEY` from Project Settings → API.
   - Restart `npm run dev` — the demo banner disappears and signup/login
     go live.
2. **Deploy (Vercel)**
   - Import this repo in Vercel, add the same env vars, deploy. Every push
     redeploys.
3. **Stripe (later — do this one with Hubert)**
   - Create the Stripe account under your own name/business, complete
     identity verification, then connect Billing + Connect with Hubert
     walking through it step by step. Do not paste Stripe keys anywhere
     until that session.

## Decisions still open (they shape later steps)

- Coverage: core 7 only, or core 7 + DeLand / Orange City?
- Your actual UpSignDown monthly bill — it sets the pricing ceiling.
- Pricing: $49 installer as seed-only (rising toward $79 later) vs flat.
- Which 2–3 Orlando installers you'd vouch for as first recruits.

Launch rule from the plan: Orlando only, Chase is installer #1, and the
bar before inviting other installers is **10 platform jobs with photo
proof and 5+ reviews**.
