-- ============================================================================
-- M1 admin review — who may read and decide fragrance submissions
--
-- Before this migration "submission update own" checked only ownership, so a
-- member could PATCH status = 'approved' on their own submission. Owners may
-- now edit a submission only while it is pending, and only leave it pending.
--
-- Admins read every submission and set its status. "Admin" is the role the
-- handle_new_user trigger stamps into app_metadata, which only the service
-- role can write; user_metadata is user-editable and never consulted. A
-- demoted admin keeps access until their current JWT expires.
-- ============================================================================

drop policy "submission update own" on public.fragrance_submissions;
create policy "submission update own while pending" on public.fragrance_submissions
  for update to authenticated
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'pending');

create policy "submission read admin" on public.fragrance_submissions
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "submission review admin" on public.fragrance_submissions
  for update to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
