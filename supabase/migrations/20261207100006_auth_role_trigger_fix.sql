-- ============================================================================
-- M0 slice ④ · Migration 0006 — fix role stamp: target raw_app_meta_data
--
-- Supabase's auth.users.app_metadata is a GENERATED stored column derived from
-- raw_app_meta_data, so migration 0005's `update auth.users set app_metadata`
-- raised "cannot update a generated column" and broke EVERY user creation
-- (500 "Database error creating new user") — including service-role admin
-- creates. Recreate the trigger to write raw_app_meta_data instead; the
-- derived app_metadata (and the JWT it feeds) picks the role up.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
set search_path = ''
security definer
as $$
declare
  new_role text;
begin
  select role_ into new_role
  from public.invite_allowlist
  where public.invite_allowlist.email = lower(new.email)
  limit 1;

  if new_role is null then
    new_role := 'member';
  end if;

  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', null)
  )
  on conflict (id) do nothing;

  -- raw_app_meta_data is the mutable source; app_metadata is derived from it.
  -- Don't overwrite a role the in-flight identity record already carries.
  if (new.raw_app_meta_data is null or not (new.raw_app_meta_data ? 'role')) then
    update auth.users
    set raw_app_meta_data = coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new_role)
    where id = new.id;
  end if;

  return new;
end;
$$;