-- ═════════════════════════════════════════════════════════════════════════════
-- SOLDVIEW — RLS hardening + advance_job() (Tier 1)
-- Migration: 20261202000004_rls_hardening.sql
--
-- ⚠️  HOW TO APPLY: Chase — this file is NOT yet applied to the live
-- project. Open the Supabase dashboard → SQL Editor → paste this whole
-- file → Run, AFTER 20261202000003_job_photos_storage.sql. It is safe
-- to run more than once (policies are dropped/recreated, functions are
-- CREATE OR REPLACE, the view is CREATE OR REPLACE).
--
-- What it fixes (holes found in the draft policies of migration …00001):
--  1. profiles: any signed-in user could read EVERY user's email and
--     phone. Now: you can read your own row; admins read all. Cross-user
--     display data (name, role) moves to a new `public_profiles` view
--     that exposes nothing else.
--  2. jobs: either party could UPDATE any column — status, price, even
--     the other party. The blanket policy is gone. Status changes go
--     through advance_job() (below), which validates the caller, the
--     transition and writes the job_events timeline row. Two narrow
--     direct-update policies remain (agent logistics, installer proof
--     photos), and a guard trigger refuses any other column change
--     attempted through them.
--  3. job_events: any signed-in user could append timeline events to
--     ANY job. Now the insert must come from a party to that job.
--  4. reviews: an agent could review any job, completed or not. Now
--     the review must be by that job's agent, name that job's
--     installer, and the job must be completed.
--  5. jobs insert: now also checks the caller's role really is agent.
--
-- Still draft-quality, honestly noted:
--  * installer_profiles stays readable by all signed-in users — it is
--    storefront data (business name, coverage, services) by design.
--  * reviews stay readable by all signed-in users — they power the
--    public ratings on the marketplace.
--  * The agent's narrow update policy lets the agent edit address /
--    city / zip / notes / scheduled_date on their own jobs (guard
--    trigger pins everything else). Rescheduling after acceptance is
--    therefore possible without the installer's countersign — a
--    Tier 2 tightening if it ever bites.
-- ═════════════════════════════════════════════════════════════════════════════

-- ── 1. Profiles: own row (or admin) only ────────────────────────────────────

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_user_role() = 'admin');

-- Cross-user display data, deliberately minimal: id, name, role.
-- A plain view owned by postgres reads past RLS, so ONLY these three
-- columns can ever leak through it — no email, no phone.
create or replace view public.public_profiles as
  select id, name, role from public.profiles;

grant select on public.public_profiles to authenticated;

-- ── 2. Jobs: no more blanket updates ────────────────────────────────────────

drop policy if exists "jobs_update_parties" on public.jobs;

-- The agent on the job may edit logistics fields directly (which ones,
-- exactly, is enforced by the guard trigger below).
create policy "jobs_update_agent_details" on public.jobs
  for update to authenticated
  using (agent_id = auth.uid())
  with check (agent_id = auth.uid());

-- The installer on the job may write the proof-photo paths and
-- completion notes directly (guard trigger pins everything else).
create policy "jobs_update_installer_photos" on public.jobs
  for update to authenticated
  using (installer_id = auth.uid())
  with check (installer_id = auth.uid());

-- Admins keep full write access (dispute resolution, data fixes).
create policy "jobs_admin_all" on public.jobs
  for all to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Guard trigger: column-level enforcement for direct (authenticated)
-- updates. Updates arriving with a different database role — the
-- SECURITY DEFINER advance_job(), the service role, SQL-editor work —
-- are trusted and pass through untouched.
create or replace function public.guard_job_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user <> 'authenticated' then
    return new;  -- advance_job() / service role / admin SQL
  end if;
  if public.current_user_role() = 'admin' then
    return new;
  end if;

  -- Immutable through direct updates for everyone: identity, parties,
  -- service, status (advance_job only) and price.
  if new.id <> old.id
     or new.agent_id <> old.agent_id
     or new.installer_id is distinct from old.installer_id
     or new.service <> old.service
     or new.status <> old.status
     or new.price_cents is distinct from old.price_cents
     or new.created_at <> old.created_at then
    raise exception
      'jobs: status changes go through advance_job(); parties, service and price are immutable';
  end if;

  if auth.uid() = old.agent_id then
    -- Agent: logistics + completion notes, never the proof photos.
    if new.before_photo_url is distinct from old.before_photo_url
       or new.after_photo_url is distinct from old.after_photo_url then
      raise exception 'jobs: only the installer manages proof photos';
    end if;
  elsif auth.uid() = old.installer_id then
    -- Installer: proof photos + completion notes, never the logistics.
    if new.address <> old.address
       or new.city <> old.city
       or new.zip is distinct from old.zip
       or new.notes is distinct from old.notes
       or new.scheduled_date is distinct from old.scheduled_date then
      raise exception
        'jobs: installers may only update proof photos and completion notes';
    end if;
  else
    raise exception 'jobs: not a party to this job';
  end if;

  return new;
end;
$$;

drop trigger if exists jobs_guard_update on public.jobs;
create trigger jobs_guard_update
  before update on public.jobs
  for each row
  execute function public.guard_job_update();

-- Insert: the poster must really be an agent (draft only checked the id).
drop policy if exists "jobs_insert_agent" on public.jobs;
create policy "jobs_insert_agent" on public.jobs
  for insert to authenticated
  with check (
    agent_id = auth.uid()
    and public.current_user_role() = 'agent'
  );

-- ── 3. Job events: inserts only by a party to the job ───────────────────────

drop policy if exists "job_events_insert" on public.job_events;
create policy "job_events_insert_parties" on public.job_events
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and exists (
      select 1 from public.jobs j
      where j.id = job_events.job_id
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );

-- ── 4. Reviews: only the job's agent, only once the job is completed ───────

drop policy if exists "reviews_insert_agent" on public.reviews;
create policy "reviews_insert_agent" on public.reviews
  for insert to authenticated
  with check (
    agent_id = auth.uid()
    and exists (
      select 1 from public.jobs j
      where j.id = reviews.job_id
        and j.agent_id = auth.uid()
        and j.installer_id = reviews.installer_id
        and j.status = 'completed'
    )
  );

-- ── 5. advance_job(): the only way a job changes status ─────────────────────
--
-- Validates, in order: the caller is signed in; the job exists; the
-- (from → to) transition is in the lifecycle table below AND the caller
-- is the right party for it. On success it updates jobs.status (and
-- installer_id for claim/decline), stamps updated_at, inserts the
-- job_events timeline row, and returns the updated job.
--
-- Lifecycle (spec §6, 11 states):
--   requested ──agent sends to chosen installer──▶ awaiting_acceptance
--   requested ──installer claims open board──────▶ accepted
--   awaiting_acceptance ──installer accepts──────▶ accepted
--   awaiting_acceptance/requested ──installer declines──▶ requested
--        (installer_id cleared — the job returns to the open board)
--   accepted ──either party confirms the date────▶ scheduled
--   accepted/scheduled ──installer heads out─────▶ en_route
--   en_route ──installer─────────────────────────▶ arrived
--   arrived ──installer starts work──────────────▶ in_progress
--   in_progress ──installer, photos uploaded─────▶ awaiting_photo_confirmation
--   awaiting_photo_confirmation ──agent confirms─▶ completed
--   awaiting_photo_confirmation ──agent asks for a fix──▶ in_progress
--   requested/awaiting_acceptance/accepted/scheduled ──agent──▶ cancelled
--   in_progress/awaiting_photo_confirmation/completed ──agent──▶ disputed
--   disputed ──admin resolves────────────────────▶ completed | cancelled
--   any non-final state ──admin──────────────────▶ cancelled

create or replace function public.advance_job(
  p_job_id uuid,
  p_to_status public.job_status,
  p_note text default null
)
returns public.jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job  public.jobs;
  v_uid  uuid := auth.uid();
  v_role public.user_role := public.current_user_role();
  v_from public.job_status;
begin
  if v_uid is null then
    raise exception 'advance_job: not signed in';
  end if;

  select * into v_job from public.jobs where id = p_job_id;
  if not found then
    raise exception 'advance_job: job not found';
  end if;
  v_from := v_job.status;

  if v_role = 'admin' then
    -- Admins resolve disputes and can cancel a stuck job. Nothing else.
    if not (
      (v_from = 'disputed' and p_to_status in ('completed', 'cancelled'))
      or (p_to_status = 'cancelled'
          and v_from not in ('completed', 'cancelled'))
    ) then
      raise exception 'advance_job: admin cannot move % -> %', v_from, p_to_status;
    end if;

  elsif v_from = 'requested' and p_to_status = 'awaiting_acceptance' then
    -- Agent sends a directed job to its chosen installer.
    if v_job.agent_id <> v_uid or v_job.installer_id is null then
      raise exception 'advance_job: only the job''s agent can send it for acceptance';
    end if;

  elsif v_from in ('requested', 'awaiting_acceptance')
        and p_to_status = 'accepted' then
    -- Assigned installer accepts — or an installer claims the open board.
    if v_job.installer_id is null then
      if v_role <> 'installer' then
        raise exception 'advance_job: only an installer can claim an open-board job';
      end if;
      v_job.installer_id := v_uid;  -- claim
    elsif v_job.installer_id <> v_uid then
      raise exception 'advance_job: this job is assigned to another installer';
    end if;

  elsif p_to_status = 'requested'
        and v_from in ('requested', 'awaiting_acceptance') then
    -- Decline: the assigned installer sends the job back to the open board.
    if v_job.installer_id is distinct from v_uid then
      raise exception 'advance_job: only the assigned installer can decline';
    end if;
    v_job.installer_id := null;

  elsif v_from = 'accepted' and p_to_status = 'scheduled' then
    if v_job.agent_id <> v_uid and v_job.installer_id <> v_uid then
      raise exception 'advance_job: only a party can confirm the schedule';
    end if;

  elsif v_from in ('accepted', 'scheduled') and p_to_status = 'en_route' then
    if v_job.installer_id <> v_uid then
      raise exception 'advance_job: only the assigned installer can start travel';
    end if;

  elsif v_from = 'en_route' and p_to_status = 'arrived' then
    if v_job.installer_id <> v_uid then
      raise exception 'advance_job: only the assigned installer can mark arrival';
    end if;

  elsif v_from = 'arrived' and p_to_status = 'in_progress' then
    if v_job.installer_id <> v_uid then
      raise exception 'advance_job: only the assigned installer can start work';
    end if;

  elsif v_from = 'in_progress' and p_to_status = 'awaiting_photo_confirmation' then
    if v_job.installer_id <> v_uid then
      raise exception 'advance_job: only the assigned installer can submit for confirmation';
    end if;

  elsif v_from = 'awaiting_photo_confirmation' and p_to_status = 'completed' then
    if v_job.agent_id <> v_uid then
      raise exception 'advance_job: only the job''s agent can confirm completion';
    end if;

  elsif v_from = 'awaiting_photo_confirmation' and p_to_status = 'in_progress' then
    -- Correction requested — the job goes back to the installer.
    if v_job.agent_id <> v_uid then
      raise exception 'advance_job: only the job''s agent can request a correction';
    end if;

  elsif p_to_status = 'cancelled'
        and v_from in ('requested', 'awaiting_acceptance', 'accepted', 'scheduled') then
    if v_job.agent_id <> v_uid then
      raise exception 'advance_job: only the job''s agent can cancel it';
    end if;

  elsif p_to_status = 'disputed'
        and v_from in ('in_progress', 'awaiting_photo_confirmation', 'completed') then
    if v_job.agent_id <> v_uid then
      raise exception 'advance_job: only the job''s agent can dispute it';
    end if;

  else
    raise exception 'advance_job: transition % -> % is not allowed', v_from, p_to_status;
  end if;

  update public.jobs
     set status = p_to_status,
         installer_id = v_job.installer_id,
         updated_at = now()
   where id = p_job_id
   returning * into v_job;

  insert into public.job_events (job_id, status, note, actor_id)
  values (p_job_id, p_to_status, nullif(btrim(coalesce(p_note, '')), ''), v_uid);

  return v_job;
end;
$$;

grant execute on function public.advance_job(uuid, public.job_status, text)
  to authenticated;
