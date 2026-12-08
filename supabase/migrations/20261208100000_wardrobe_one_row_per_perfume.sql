-- A perfume sits in a user's wardrobe once, with one status. The detail page's
-- "add to wardrobe" control relies on this: a double click or a second tab
-- must not create a second row. The SPA treats the resulting 23505 as
-- "already there" and refetches.

-- Duplicates may appear before this runs (the SPA ships first). Keep the
-- oldest row per (user, perfume) so the constraint can be added.
delete from public.wardrobe_items newer
using public.wardrobe_items older
where newer.user_id = older.user_id
  and newer.fragrance_id = older.fragrance_id
  and (newer.created_at, newer.id) > (older.created_at, older.id);

alter table public.wardrobe_items
  add constraint wardrobe_items_user_fragrance_key unique (user_id, fragrance_id);

-- The unique index leads with user_id, so it serves the per-user list query.
drop index public.wardrobe_items_user_id_idx;
