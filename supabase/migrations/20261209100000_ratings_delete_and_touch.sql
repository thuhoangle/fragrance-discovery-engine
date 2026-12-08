-- Ratings already hold one row per (user, perfume): the primary key is
-- (user_id, fragrance_id), so the SPA upserts on it and no dedupe is needed.

-- The SPA lets a user clear a rating. Without a delete policy RLS filters
-- every row out of the DELETE, which then succeeds with 0 rows affected.
create policy "rating delete own" on public.ratings
  for delete to authenticated using (user_id = auth.uid());

-- An upsert that updates an existing rating must move updated_at too: the
-- taste vector (M5) may decay by recency, and the client never sends it.
create function public.ratings_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger ratings_touch_updated_at
  before update on public.ratings
  for each row execute function public.ratings_touch_updated_at();

-- The primary key leads with user_id, so it serves the per-user list query.
drop index public.ratings_user_id_idx;
