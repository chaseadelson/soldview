-- ═════════════════════════════════════════════════════════════════════
-- SOLDVIEW — install + removal bundle price (installer-offered)
-- Migration: 20261206000006_bundle_price.sql
--
-- ⚠️  NOT YET APPLIED. Chase pastes this file into the Supabase SQL
-- Editor and runs it. Until then the app degrades gracefully: every
-- read of the new column is a separate, failure-tolerant query, so
-- without this column the bundle is simply not offered in live mode
-- and installer settings keep saving everything else. Demo mode and
-- installer #1's config fallback ($75, lib/config.ts) are unaffected.
--
-- What it does:
--  * Adds ONE nullable column, installer_profiles.bundle_price_cents:
--    the installer's optional install + removal bundle price, in
--    integer cents. NULL = the installer does not offer a bundle.
--    It sits alongside the per-service rates conceptually; the column
--    inherits the table's existing RLS (agents can read storefront
--    rows, installers update only their own row), so no policy
--    changes are needed.
--  * A CHECK keeps the price non-negative when set.
--
-- Safe to re-run: ADD COLUMN IF NOT EXISTS + a guarded constraint.
-- ═════════════════════════════════════════════════════════════════════

alter table public.installer_profiles
  add column if not exists bundle_price_cents integer;

comment on column public.installer_profiles.bundle_price_cents is
  'Optional install + removal bundle price (integer cents). NULL = no bundle offered. Set by the installer in storefront settings.';

do $$
begin
  alter table public.installer_profiles
    add constraint installer_profiles_bundle_price_nonneg
    check (bundle_price_cents is null or bundle_price_cents >= 0);
exception
  when duplicate_object then null;
end $$;
