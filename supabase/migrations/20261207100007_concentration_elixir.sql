-- M1-g: full-catalog ingest found concentration 'elixir' (3 perfumes) not in the
-- enum. Append-only: add the value, never alter existing rows.
alter type public.concentration add value if not exists 'elixir';
