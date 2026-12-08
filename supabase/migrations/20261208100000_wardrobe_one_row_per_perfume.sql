-- A perfume sits in a user's wardrobe once, with one status. The detail page's
-- "add to wardrobe" control relies on this: a double click or a second tab
-- must not create a second row. The SPA treats the resulting 23505 as
-- "already there" and refetches.
alter table public.wardrobe_items
  add constraint wardrobe_items_user_fragrance_key unique (user_id, fragrance_id);

-- The unique index leads with user_id, so it serves the per-user list query.
drop index public.wardrobe_items_user_id_idx;
