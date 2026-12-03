-- ═════════════════════════════════════════════════════════════════════════════
-- SOLDVIEW — job photo storage (Tier 1, Soldview Track)
-- Migration: 20261202000003_job_photos_storage.sql
--
-- ⚠️  HOW TO APPLY: Chase — this file is NOT yet applied to the live
-- project. Open the Supabase dashboard → SQL Editor → paste this whole
-- file → Run. Apply it BEFORE 20261202000004_rls_hardening.sql.
-- It is safe to run more than once (bucket insert is ON CONFLICT DO
-- NOTHING; policies are dropped/recreated).
--
-- What it does:
--  * Creates a PRIVATE storage bucket `job-photos`.
--  * Path convention: jobs/<job_id>/<file> — e.g.
--      jobs/3f2…/before-20261203-141500.jpg
--      jobs/3f2…/after-20261203-150210.jpg
--    The app stores the object path in jobs.before_photo_url /
--    jobs.after_photo_url and renders photos through short-lived
--    signed URLs, so the bucket itself never goes public.
--  * Storage policies: only the parties on the job (its agent, its
--    installer) and admins can read / upload / overwrite / delete
--    objects under that job's folder. Nobody else — including other
--    signed-in users — can touch them.
-- ═════════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public)
values ('job-photos', 'job-photos', false)
on conflict (id) do nothing;

-- ── Policies on storage.objects ──────────────────────────────────────────────
-- The job id is the second path segment: jobs/<job_id>/<file>.
-- Compared as text (jobs.id::text) so a malformed path can never raise
-- a cast error inside a policy — it simply matches no job.

drop policy if exists "job_photos_select_parties" on storage.objects;
create policy "job_photos_select_parties" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'job-photos'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[2]
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );

drop policy if exists "job_photos_insert_parties" on storage.objects;
create policy "job_photos_insert_parties" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'job-photos'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[2]
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );

-- UPDATE covers upsert/overwrite of an existing object.
drop policy if exists "job_photos_update_parties" on storage.objects;
create policy "job_photos_update_parties" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'job-photos'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[2]
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  )
  with check (
    bucket_id = 'job-photos'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[2]
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );

drop policy if exists "job_photos_delete_parties" on storage.objects;
create policy "job_photos_delete_parties" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'job-photos'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[2]
        and (j.agent_id = auth.uid()
             or j.installer_id = auth.uid()
             or public.current_user_role() = 'admin')
    )
  );
