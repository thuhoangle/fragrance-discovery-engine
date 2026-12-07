-- ============================================================================
-- M0 slice ③ · Migration 0002 — Invite allowlist + auth helpers
--
-- Invite-only auth: a non-invited email must NOT be able to create an account.
-- Gating happens in Supabase Auth's `before_user_created` hook (enabled in
-- supabase/config.jsonc). The function below is granted to supabase_auth_admin
-- so Auth can call it; it raises unless the signup email is on the allowlist,
-- and stamps the allowlist role into app_metadata so RLS/UI can branch on it.
-- A profile row is created automatically on signup via the auth.users trigger.
-- ============================================================================

create table public.invite_allowlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  -- 'member' for invited friends; an admin role exists for you only (invite the
  -- admin email first, then promote — there's intentionally no self-serve path)
  role_ text not null default 'member',
  invited_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

-- Signup gate. Enabled via [auth.hook.before_user_created] in config.jsonc.
-- Signature is fixed by Supabase Auth: (jsonb) -> jsonb. The param is NEW_USER
-- because `user` is a reserved word in Postgres.
create or replace function public.before_user_created_hook(new_user jsonb)
returns jsonb
language plpgsql
set search_path = ''
security definer
as $$
declare
  email_to_check text := lower(coalesce(new_user->>'email', ''));
  allow_row public.invite_allowlist;
begin
  -- service-role / admin creates (e.g. seeding admins) are not user signups;
  -- only gate flows that present an email through the Auth API.
  if email_to_check = '' then
    raise exception 'email is required for signup';
  end if;

  select * into allow_row
  from public.invite_allowlist
  where public.invite_allowlist.email = email_to_check;

  if allow_row.id is null then
    raise exception 'email is not on the invite allowlist';
  end if;

  -- stamp the allowlisted role into app_metadata (Auth merges this back).
  -- NOTE: jsonb_set refuses to create an intermediate key, so merge with ||
  -- instead — that builds app_metadata when it doesn't exist yet.
  return new_user || jsonb_build_object(
    'app_metadata',
    coalesce(new_user->'app_metadata', '{}'::jsonb) || jsonb_build_object('role', allow_row.role_)
  );
end;
$$;

-- Supabase Auth runs the hook as supabase_auth_admin.
grant execute on function public.before_user_created_hook(jsonb) to supabase_auth_admin;

-- Auto-create a profile when a user confirms signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
set search_path = ''
security definer
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', null)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();