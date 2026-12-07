-- ============================================================================
-- M0 slice ④ · Migration 0005 — stamp allowlist role via trigger
--
-- Supabase's current Auth contract treats `before_user_created` as a pure
-- allow/deny gate: its return payload — including any app_metadata merge — is
-- IGNORED (BeforeUserCreatedOutput is an empty struct in supabase/auth). So
-- migration 0004's role-stamping-on-return never lands on the created user.
--
-- Fix: stamp app_metadata.role in the existing AFTER INSERT trigger on
-- auth.users (handle_new_user) instead. The JWT is minted after user creation,
-- inside the same transaction, so the stamped role appears in the initial
-- access token. The hook itself becomes a pure gate (allow/deny only).
-- ============================================================================

-- 1) Trim the hook back to allow/deny only (return is ignored by Auth anyway).
create or replace function public.before_user_created_hook(new_user jsonb)
returns jsonb
language plpgsql
set search_path = ''
security definer
as $$
declare
  email_to_check text := lower(
    coalesce(
      nullif(new_user->'user'->>'email', ''),  -- current wrapped contract
      new_user->>'email'                        -- legacy flat fallback
    )
  );
  allow_row public.invite_allowlist;
begin
  -- service-role / admin creates are not user signups; only gate flows that
  -- present an email through the Auth API.
  if email_to_check = '' then
    raise exception 'email is required for signup';
  end if;

  select * into allow_row
  from public.invite_allowlist
  where public.invite_allowlist.email = email_to_check;

  if allow_row.id is null then
    raise exception 'email is not on the invite allowlist';
  end if;

  return new_user;
end;
$$;

grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.before_user_created_hook(jsonb) from anon, authenticated;

-- 2) Seed the profile AND stamp the allowlist role on user creation.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
set search_path = ''
security definer
as $$
declare
  new_role text := 'member';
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

  -- Auth may still merge some app_metadata; only default the role when we
  -- didn't already receive one from the identity provider.
  if (new.app_metadata is null or not (new.app_metadata ? 'role')) then
    update auth.users
    set app_metadata = coalesce(new.app_metadata, '{}'::jsonb) || jsonb_build_object('role', new_role)
    where id = new.id;
  end if;

  return new;
end;
$$;