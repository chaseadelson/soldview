-- ═════════════════════════════════════════════════════════════════════════════
-- SOLDVIEW — photo completion + AI photo check (field-flow update)
-- Migration: 20261202000005_photo_completion.sql
--
-- ⚠️  HOW TO APPLY: Chase — paste this whole file into the Supabase
-- dashboard → SQL Editor → Run, AFTER 20261202000004_rls_hardening.sql.
-- Safe to run more than once (columns are IF NOT EXISTS, the function
-- is CREATE OR REPLACE).
--
-- What it changes, from Chase's field feedback (2026-12-03):
--  1. The photo IS the confirmation. The installer's flow is now:
--     Accept → En route → take the job photo → job completes. The
--     assigned installer may call advance_job(job, 'completed') from
--     en_route / arrived / in_progress / awaiting_photo_confirmation;
--     the function records the states it passes through (arrived,
--     in_progress, awaiting_photo_confirmation) as timeline events
--     noted "auto — photo submitted", then the completion event.
--     The agent no longer confirms completion — the agent keeps live
--     status, the photo, and Report-a-problem (dispute), which stays
--     available after completion exactly as before.
--  2. jobs gains the AI photo-check result columns. The check itself
--     runs in the app (app/api/photo-check) when OPENAI_API_KEY is
--     configured; the verdict is ADVISORY ONLY — it is stored for
--     display and never gates a transition.
-- ═════════════════════════════════════════════════════════════════════════════

-- ── 1. AI photo-check columns ───────────────────────────────────────────────

alter table public.jobs
  add column if not exists photo_ai_verdict text,
  add column if not exists photo_ai_note text,
  add column if not exists photo_ai_at timestamptz;

-- ── 2. advance_job(): + installer photo completion ──────────────────────────
--
-- Identical to migration …00004 except for the new branch marked
-- "PHOTO COMPLETION" below and the auto-passed timeline events it
-- writes after the status update.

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
  -- States auto-passed by a photo completion, in lifecycle order.
  v_auto public.job_status[] := '{}';
  v_i    integer;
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

  elsif p_to_status = 'completed'
        and v_from in ('en_route', 'arrived', 'in_progress',
                       'awaiting_photo_confirmation')
        and v_job.installer_id = v_uid then
    -- ── PHOTO COMPLETION (new) ──────────────────────────────────────
    -- The assigned installer finishes the job by submitting the job
    -- photo (the app calls this right after the upload lands). Every
    -- state between here and completion is written to the timeline as
    -- an auto-passed event below. This branch sits BEFORE the agent
    -- branch so an installer completing their own job is never mistaken
    -- for an agent confirmation.
    v_auto := case v_from
      when 'en_route' then
        array['arrived', 'in_progress',
              'awaiting_photo_confirmation']::public.job_status[]
      when 'arrived' then
        array['in_progress',
              'awaiting_photo_confirmation']::public.job_status[]
      when 'in_progress' then
        array['awaiting_photo_confirmation']::public.job_status[]
      else '{}'::public.job_status[]
    end;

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

  -- Auto-passed states from a photo completion land on the timeline
  -- first, timestamped just before the completion event so the
  -- chronological order reads correctly.
  if coalesce(array_length(v_auto, 1), 0) > 0 then
    for v_i in 1 .. array_length(v_auto, 1) loop
      insert into public.job_events (job_id, status, note, actor_id, created_at)
      values (
        p_job_id,
        v_auto[v_i],
        'auto — photo submitted',
        v_uid,
        now() - ((array_length(v_auto, 1) - v_i + 1) * interval '1 second')
      );
    end loop;
  end if;

  insert into public.job_events (job_id, status, note, actor_id)
  values (p_job_id, p_to_status, nullif(btrim(coalesce(p_note, '')), ''), v_uid);

  return v_job;
end;
$$;

grant execute on function public.advance_job(uuid, public.job_status, text)
  to authenticated;
