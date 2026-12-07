-- ============================================================================
-- M0 slice ③ · Migration 0003 — Row Level Security
--
-- Zones and their posture (docs/plan.md §4):
--   Reference/Derived — any authenticated user may SELECT; writes only via the
--                       service role (ingest/admin). anon gets nothing.
--   User zone         — owner-only for every operation (user_id = auth.uid()).
--   invite_allowlist  — NO user policies at all: readable only through the
--                       security-definer hook and the service role, so an
--                       allowlist row can never be enumerated by a user.
-- service_role bypasses RLS entirely (Postgres builtin), which is exactly what
-- ingest scripts and the admin path need — that is also why the SPA connects
-- with the anon key, never the service key.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Grants (explicit, not relying on auto-expose defaults)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

-- Reference zone reads
grant select on public.brands, public.families, public.perfumers, public.sources,
  public.notes, public.note_aliases, public.accords, public.note_accord_map,
  public.fragrances, public.fragrance_notes, public.fragrance_accords,
  public.fragrance_perfumers, public.fragrance_features
  to authenticated;

-- User zone: full CRUD for the owner (policies gate rows, grants gate tables)
grant select, insert, update, delete on public.wardrobe_items, public.wear_logs,
  public.ratings, public.fragrance_submissions to authenticated;
grant select, insert, update on public.profiles to authenticated;

-- ===========================================================================
-- Enable RLS everywhere (public surface)
-- ===========================================================================
alter table public.brands enable row level security;
alter table public.families enable row level security;
alter table public.perfumers enable row level security;
alter table public.sources enable row level security;
alter table public.notes enable row level security;
alter table public.note_aliases enable row level security;
alter table public.accords enable row level security;
alter table public.note_accord_map enable row level security;
alter table public.fragrances enable row level security;
alter table public.fragrance_notes enable row level security;
alter table public.fragrance_accords enable row level security;
alter table public.fragrance_perfumers enable row level security;
alter table public.fragrance_features enable row level security;
alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.wear_logs enable row level security;
alter table public.ratings enable row level security;
alter table public.fragrance_submissions enable row level security;
alter table public.invite_allowlist enable row level security;

-- ===========================================================================
-- Reference zone: authenticated read-only
-- ===========================================================================
do $$
declare
  t text;
begin
  foreach t in array array[
    'public.brands', 'public.families', 'public.perfumers', 'public.sources',
    'public.notes', 'public.note_aliases', 'public.accords', 'public.note_accord_map',
    'public.fragrances', 'public.fragrance_notes', 'public.fragrance_accords',
    'public.fragrance_perfumers', 'public.fragrance_features'
  ]
  loop
    execute format(
      'create policy "ref read: authenticated" on %s for select to authenticated using (true)',
      t
    );
  end loop;
end $$;

-- ===========================================================================
-- User zone: owner-only
-- ===========================================================================
create policy "profile read own" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "profile update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "wardrobe read own" on public.wardrobe_items for select to authenticated using (user_id = auth.uid());
create policy "wardrobe insert own" on public.wardrobe_items for insert to authenticated with check (user_id = auth.uid());
create policy "wardrobe update own" on public.wardrobe_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "wardrobe delete own" on public.wardrobe_items for delete to authenticated using (user_id = auth.uid());

create policy "wear read own" on public.wear_logs for select to authenticated using (user_id = auth.uid());
create policy "wear insert own" on public.wear_logs for insert to authenticated with check (user_id = auth.uid());
create policy "wear update own" on public.wear_logs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "wear delete own" on public.wear_logs for delete to authenticated using (user_id = auth.uid());

create policy "rating read own" on public.ratings for select to authenticated using (user_id = auth.uid());
create policy "rating upsert own" on public.ratings for insert to authenticated with check (user_id = auth.uid());
create policy "rating update own" on public.ratings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "submission insert own" on public.fragrance_submissions for insert to authenticated with check (user_id = auth.uid());
create policy "submission read own" on public.fragrance_submissions for select to authenticated using (user_id = auth.uid());
create policy "submission update own" on public.fragrance_submissions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- invite_allowlist deliberately has NO policies: users cannot touch it at all.