-- ═════════════════════════════════════════════════════════════════════
-- TARESIC — profiles on signup (Phase 2 wiring)
-- Migration: 20261202000002_profiles_on_signup.sql
--
-- ⚠️  HOW TO APPLY: this file is NOT yet applied to the live project.
-- Chase: open the Supabase dashboard → SQL Editor → paste this whole
-- file → Run. (Or `supabase db push` with the CLI.) It is safe to run
-- more than once — the function is CREATE OR REPLACE and the trigger
-- is dropped/recreated.
--
-- What it does:
--  * Adds a SECURITY DEFINER trigger on auth.users AFTER INSERT.
--  * Every new signup gets a matching public.profiles row, built from
--    the user's auth metadata (raw_user_meta_data): role, name, phone.
--    Email comes from the auth row itself.
--  * Also creates the role stub: public.agent_profiles for agents,
--    public.installer_profiles for installers (business_name defaults
--    to the person's name until they fill in their storefront).
--  * The trigger fires when the auth row is created — i.e. at signup,
--    before email confirmation — so the profile already exists at
--    first login and post-login role routing can rely on it.
--
-- Role safety:
--  * Only 'agent' and 'installer' are accepted from signup metadata.
--  * 'admin' can NEVER be self-assigned through signup: a missing,
--    invalid, or 'admin' role in metadata falls back to 'agent'.
--    Real admins are promoted by hand in the SQL editor, e.g.
--      update public.profiles set role = 'admin' where email = '…';
--
-- Why SECURITY DEFINER: public.profiles has RLS enabled and no INSERT
-- policy for the `authenticated` role, so a trigger running as the
-- signing-up user could not insert its own profile row. The function
-- runs as its owner (postgres) and bypasses RLS for this one insert.
-- search_path is pinned to `public` so the function cannot be tricked
-- into resolving objects from another schema.
-- ═════════════════════════════════════════════════════════════════════

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role_text text := lower(coalesce(new.raw_user_meta_data ->> 'role', ''));
  v_role      public.user_role;
  v_name      text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), '');
  v_phone     text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');
  v_business  text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'business_name', '')), '');
begin
  -- Role: only agent/installer may come from signup; anything else
  -- (including 'admin') defaults to 'agent'.
  if v_role_text in ('agent', 'installer') then
    v_role := v_role_text::public.user_role;
  else
    v_role := 'agent'::public.user_role;
  end if;

  -- profiles.name is NOT NULL — fall back to the email's local part.
  if v_name is null then
    v_name := coalesce(
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'New user'
    );
  end if;

  -- Phone: metadata first, then the auth row's own phone (phone signups).
  if v_phone is null and new.phone is not null and new.phone <> '' then
    v_phone := new.phone;
  end if;

  insert into public.profiles (id, role, name, email, phone)
  values (new.id, v_role, v_name, coalesce(new.email, ''), v_phone)
  on conflict (id) do nothing;

  if v_role = 'installer' then
    insert into public.installer_profiles (profile_id, business_name)
    values (new.id, coalesce(v_business, v_name))
    on conflict (profile_id) do nothing;
  else
    insert into public.agent_profiles (profile_id)
    values (new.id)
    on conflict (profile_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
