-- ═════════════════════════════════════════════════════════════════════════════
-- SOLDVIEW — sign sold state (Signs board "Mark as sold")
-- Migration: 20261219000007_sign_sold_at.sql
--
-- ⚠️  HOW TO APPLY: Chase — paste this whole file into the Supabase
-- dashboard → SQL Editor → Run, AFTER 20261206000006_bundle_price.sql.
-- Safe to run more than once (ADD COLUMN IF NOT EXISTS).
--
-- What it adds: one nullable column, jobs.sold_at. A "sign" in the app
-- IS a completed installation job (the Signs board derives signs from
-- jobs — there is no separate signs table), so the sold state lives on
-- the install job itself: NULL = not sold, a timestamp = the agent
-- marked the listing sold at that moment.
--
-- No new policies: the column rides the existing jobs row policies.
-- The agent on the job writes it through the existing
-- "jobs_update_agent_details" policy, and the guard trigger from
-- migration …00004 permits it — sold_at is not one of the pinned
-- columns (parties, service, status, price, proof photos), and status
-- itself still only moves through advance_job().
--
-- Until this runs, the app degrades gracefully: the Signs board reads
-- sold_at in a separate tolerant query (an error reads as "not sold")
-- and Mark as sold fails soft with an in-app note. Nothing breaks.
-- ═════════════════════════════════════════════════════════════════════════════

alter table public.jobs
  add column if not exists sold_at timestamptz;

comment on column public.jobs.sold_at is
  'When the agent marked this installation''s listing sold (Signs board). NULL = not sold.';
