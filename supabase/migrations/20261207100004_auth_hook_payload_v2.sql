-- ============================================================================
-- M0 slice ④ · Migration 0004 — fix before_user_created hook payload contract
--
-- Supabase moved the `before_user_created` hook payload shape: older Auth
-- versions sent the flat user object at the top level, the current contract
-- wraps it under `user` and adds a `metadata` field:
--
--   { "metadata": { ... }, "user": { "id", "email", ... } }
--
-- Migration 0002 read `new_user->>'email'` (top level), which is empty under
-- the new shape — so EVERY signup raised "email is required", including
-- allowlisted ones. This migration recreates the hook to read the email from
-- `user.email` first (with a top-level fallback for legacy shapes) and stamps
-- the allowlist role into the matching app_metadata location.
-- ============================================================================

create or replace function public.before_user_created_hook(new_user jsonb)
returns jsonb
language plpgsql
set search_path = ''
security definer
as $$
declare
  -- current contract nests the user under 'user'; legacy sent it flat
  email_to_check text := lower(
    coalesce(
      nullif(new_user->'user'->>'email', ''),  -- current shape
      new_user->>'email'                        -- legacy / passthrough fallback
    )
  );
  allow_row public.invite_allowlist;
  meta jsonb;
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

  -- stamp the allowlisted role into the app_metadata of whichever shape we got.
  meta := coalesce(
    case
      when (new_user ? 'user') then new_user->'user'->'app_metadata'
      else new_user->'app_metadata'
    end,
    '{}'::jsonb
  ) || jsonb_build_object('role', allow_row.role_);

  if (new_user ? 'user') then
    return jsonb_set(new_user, '{user,app_metadata}', meta, true);
  end if;

  return new_user || jsonb_build_object(
    'app_metadata',
    coalesce(new_user->'app_metadata', '{}'::jsonb) || jsonb_build_object('role', allow_row.role_)
  );
end;
$$;

grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.before_user_created_hook(jsonb) from anon, authenticated;