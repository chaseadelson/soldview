-- ═════════════════════════════════════════════════════════════════════════════
-- TARESIC — initial schema (Phase 2 foundation)
-- Migration: 20261202000001_initial_schema.sql
--
-- Apply with the Supabase CLI (`supabase db push`) or paste into the Supabase
-- SQL editor once Chase has created the (free) Supabase project.
--
-- Design notes:
--  * profiles.id references auth.users — one row per account, role-driven.
--  * Money is integer cents everywhere. Never floats for money.
--  * jobs carries an 11-state status enum; every transition is also written
--    to job_events, which is the chronological timeline the UI renders.
--  * settings mirrors lib/config.ts — the database is authoritative in
--    production; the TS config is the demo-mode fallback.
--  * RLS is enabled on every table. The policies at the bottom are a DRAFT
--    (see the banner above them) and must be reviewed before real users.
-- ═════════════════════════════════════════════════════════════════════════════

create extension if not exists "pgcrypto";

-- ── Reset preamble (added 2026-12-02, fix v2) ────────────────────────────────
-- The first live run (2026-12-02) failed at the asset_movements policy with
-- ERROR 42883 (uuid = text): inside the EXISTS subquery, the unqualified name
-- `asset_id` resolved to public.assets.asset_id (the TEXT human/QR id) instead
-- of the outer asset_movements.asset_id (uuid). Fix: fully qualify outer
-- columns in both EXISTS policies below. This preamble drops only the objects
-- THIS migration creates, so the script is safe to re-run after a partial or
-- failed attempt. Brand-new project: no real data exists to lose.
drop table if exists public.asset_movements cascade;
drop table if exists public.assets cascade;
drop table if exists public.reviews cascade;
drop table if exists public.job_events cascade;
drop table if exists public.jobs cascade;
drop table if exists public.subscriptions cascade;
drop table if exists public.agent_profiles cascade;
drop table if exists public.installer_profiles cascade;
drop table if exists public.profiles cascade;
drop table if exists public.settings cascade;
drop table if exists public.feature_flags cascade;
drop function if exists public.current_user_role();
drop type if exists public.subscription_status;
drop type if exists public.asset_status;
drop type if exists public.job_status;
drop type if exists public.service_type;
drop type if exists public.user_role;

-- ── Enums ────────────────────────────────────────────────────────────────────

create type public.user_role as enum ('agent', 'installer', 'admin');

create type public.service_type as enum (
  'installation', 'removal', 'relocation', 'maintenance',
  'riders', 'open_house', 'custom'
);

create type public.job_status as enum (
  'requested', 'awaiting_acceptance', 'accepted', 'scheduled',
  'en_route', 'arrived', 'in_progress', 'awaiting_photo_confirmation',
  'completed', 'cancelled', 'disputed'
);

create type public.asset_status as enum (
  'available', 'reserved', 'installed', 'in_transit',
  'damaged', 'missing', 'retired'
);

create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'cancelled', 'incomplete'
);

-- ── Profiles ─────────────────────────────────────────────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null,
  name        text not null,
  email       text not null,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.installer_profiles (
  profile_id          uuid primary key references public.profiles (id) on delete cascade,
  business_name       text not null,
  base_town           text,
  coverage_towns      text[] not null default '{}',
  services            public.service_type[] not null default '{}',
  verified            boolean not null default false,
  response_time_mins  integer,               -- typical first response
  on_time_pct         numeric(5,2),          -- 0–100, computed from jobs in production
  service_radius_miles integer,
  available           boolean not null default true,
  bio                 text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.agent_profiles (
  profile_id    uuid primary key references public.profiles (id) on delete cascade,
  brokerage     text,                        -- brokerage / company (Taresic Business later)
  license_no    text,
  home_town     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ── Jobs + timeline ──────────────────────────────────────────────────────────

create table public.jobs (
  id              uuid primary key default gen_random_uuid(),
  agent_id        uuid not null references public.profiles (id),
  installer_id    uuid references public.profiles (id),  -- null = open board
  service         public.service_type not null,
  address         text not null,
  city            text not null,
  zip             text,
  status          public.job_status not null default 'requested',
  scheduled_date  date,
  price_cents     integer,                   -- agreed job price, integer cents
  notes           text,
  -- Taresic Track: photo proof. GPS alone is NEVER proof of completion.
  before_photo_url text,
  after_photo_url  text,
  completion_notes text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index jobs_agent_idx     on public.jobs (agent_id);
create index jobs_installer_idx on public.jobs (installer_id);
create index jobs_status_idx    on public.jobs (status);

create table public.job_events (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs (id) on delete cascade,
  status      public.job_status not null,
  note        text,
  actor_id    uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create index job_events_job_idx on public.job_events (job_id, created_at);

-- ── Assets (Taresic Inventory) ───────────────────────────────────────────────

create table public.assets (
  id                uuid primary key default gen_random_uuid(),
  asset_id          text not null unique,    -- human/QR id, e.g. 'TS-POST-001'
  type              text not null,           -- panel, vinyl post, rider, lockbox, …
  status            public.asset_status not null default 'available',
  owner_id          uuid references public.profiles (id),
  storage_location  text,
  condition         text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.asset_movements (
  id          uuid primary key default gen_random_uuid(),
  asset_id    uuid not null references public.assets (id) on delete cascade,
  from_status public.asset_status,
  to_status   public.asset_status not null,
  location    text,
  note        text,
  actor_id    uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create index asset_movements_asset_idx on public.asset_movements (asset_id, created_at);

-- ── Reviews (one per completed job, enforced by the unique constraint) ──────

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null unique references public.jobs (id) on delete cascade,
  agent_id      uuid not null references public.profiles (id),
  installer_id  uuid not null references public.profiles (id),
  rating        integer not null check (rating between 1 and 5),
  text          text,
  created_at    timestamptz not null default now()
);

-- ── Subscriptions (Stripe Billing will own the truth once connected) ───────

create table public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  plan                  text not null check (plan in ('agent', 'installer')),
  status                public.subscription_status not null default 'incomplete',
  stripe_customer_id    text,
  stripe_subscription_id text,
  current_period_end    timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id);

-- ── Settings + feature flags ─────────────────────────────────────────────────

create table public.settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_at  timestamptz not null default now()
);

-- Prototype pricing values — NOT final pricing (see plan). Mirrors lib/config.ts.
insert into public.settings (key, value, description) values
  ('agent_price_cents',     '2900', 'Agent subscription, monthly, integer cents'),
  ('installer_price_cents', '4900', 'Installer subscription, monthly, integer cents'),
  ('founding_discount_pct', '20',   'Founding-member discount percent at launch'),
  ('per_job_fee_cents',     '0',    'Per-job platform fee — $0 at launch, by design')
on conflict (key) do nothing;

create table public.feature_flags (
  key         text primary key,
  enabled     boolean not null default false,
  description text,
  updated_at  timestamptz not null default now()
);

insert into public.feature_flags (key, enabled, description) values
  ('marketplace_open',    false, 'Public marketplace browse'),
  ('stripe_billing',      false, 'Stripe subscriptions — needs Chase''s Stripe account + approval'),
  ('stripe_connect',      false, 'Stripe Connect installer payouts'),
  ('taresic_intelligence', false, 'AI features — later phase, never ahead of the core marketplace'),
  ('taresic_business',    false, 'Brokerage-level accounts'),
  ('sms_notifications',   false, 'Twilio SMS — later phase'),
  ('second_city',         false, 'Expansion beyond Orlando')
on conflict (key) do nothing;

-- ── Helpers ──────────────────────────────────────────────────────────────────

create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- ROW-LEVEL SECURITY — ⚠️ DRAFT POLICIES ⚠️
-- These policies express the intended role model (agents see their own jobs,
-- installers see jobs assigned to them or on the open board, admins see all,
-- customer records / messages / precise locations / photos stay private to
-- the parties on the job). They are a starting draft for Phase 2 and MUST be
-- reviewed and tested with real test accounts before any production launch.
-- ═════════════════════════════════════════════════════════════════════════════

alter table public.profiles           enable row level security;
alter table public.installer_profiles enable row level security;
alter table public.agent_profiles     enable row level security;
alter table public.jobs               enable row level security;
alter table public.job_events         enable row level security;
alter table public.assets             enable row level security;
alter table public.asset_movements    enable row level security;
alter table public.reviews            enable row level security;
alter table public.subscriptions      enable row level security;
alter table public.settings           enable row level security;
alter table public.feature_flags      enable row level security;

-- Profiles: readable by signed-in users (marketplace needs installer info);
-- writable only by the owner; admins can do everything.
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid());
create policy "profiles_admin_all" on public.profiles
  for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Installer profiles: public storefront data for signed-in users.
create policy "installer_profiles_select" on public.installer_profiles
  for select to authenticated using (true);
create policy "installer_profiles_update_own" on public.installer_profiles
  for update to authenticated using (profile_id = auth.uid());

-- Agent profiles: private to the owner and admins.
create policy "agent_profiles_own" on public.agent_profiles
  for all to authenticated
  using (profile_id = auth.uid() or public.current_user_role() = 'admin')
  with check (profile_id = auth.uid() or public.current_user_role() = 'admin');

-- Jobs: the agent on the job, the installer on the job, installers browsing
-- the open board (installer_id is null), and admins.
create policy "jobs_select_parties" on public.jobs
  for select to authenticated using (
    agent_id = auth.uid()
    or installer_id = auth.uid()
    or installer_id is null
    or public.current_user_role() = 'admin'
  );
create policy "jobs_insert_agent" on public.jobs
  for insert to authenticated with check (agent_id = auth.uid());
create policy "jobs_update_parties" on public.jobs
  for update to authenticated using (
    agent_id = auth.uid()
    or installer_id = auth.uid()
    or public.current_user_role() = 'admin'
  );

-- Job timeline: follows job visibility.
create policy "job_events_select" on public.job_events
  for select to authenticated using (
    exists (
      select 1 from public.jobs j
      where j.id = job_events.job_id
        and (j.agent_id = auth.uid() or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );
create policy "job_events_insert" on public.job_events
  for insert to authenticated with check (actor_id = auth.uid());

-- Assets: owners manage their own; admins all. (Marketplace counts are
-- exposed via installer_profiles summaries, not raw asset rows.)
create policy "assets_own" on public.assets
  for all to authenticated
  using (owner_id = auth.uid() or public.current_user_role() = 'admin')
  with check (owner_id = auth.uid() or public.current_user_role() = 'admin');
create policy "asset_movements_own" on public.asset_movements
  for all to authenticated
  using (
    exists (select 1 from public.assets a
            where a.id = asset_movements.asset_id
              and (a.owner_id = auth.uid() or public.current_user_role() = 'admin'))
  );

-- Reviews: readable by signed-in users (they power installer ratings);
-- only the agent on the completed job may write one (app layer also checks
-- job status = 'completed').
create policy "reviews_select" on public.reviews
  for select to authenticated using (true);
create policy "reviews_insert_agent" on public.reviews
  for insert to authenticated with check (agent_id = auth.uid());

-- Subscriptions: own rows only; admins read all.
create policy "subscriptions_own" on public.subscriptions
  for select to authenticated using (
    user_id = auth.uid() or public.current_user_role() = 'admin'
  );

-- Settings + flags: readable by signed-in users (pricing is public);
-- writable by admins only.
create policy "settings_select" on public.settings
  for select to authenticated using (true);
create policy "settings_admin_write" on public.settings
  for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
create policy "flags_select" on public.feature_flags
  for select to authenticated using (true);
create policy "flags_admin_write" on public.feature_flags
  for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');
