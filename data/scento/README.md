# Scento seed harvest (M1)

Curated, family-balanced perfume dataset harvested from the free
**[Scento Perfume API](https://www.scento.com/developers)** — read-only, no key,
open CORS. Source of the golden content the engine will run on in M1/M2.

## How to regenerate

```bash
pnpm harvest:scento        # = node scripts/scento-harvest.mjs
```

Writes `data/scento/seed.jsonl` (gitignored — regenerable, so licensed data is
never committed to the repo).

What it pulls, per family:

1. `GET /families` → the 14 Scento families (id / name / definition / count).
2. `GET /families/{id}` → `exemplars[]` → collect the `/perfumes/{slug}` URLs.
3. `GET /perfumes/{slug}` → normalized portrait (pyramid **or** flat notes).
4. `GET /perfumes/{slug}/neighbours` (top 10) → free **validation set** the engine
   can be checked against.

53 perfumes across 14 families; every record has notes (31 pyramid, 22 flat).

## Attribution

Data © Scento, used with credit per their developer FAQ. Each record carries its
`scento_page` link and the cite line **"Scento Perfume API, scento.com"**. Keep
that attribution wherever the dataset (or a derivative seed) is shipped.

Scento's own note on crediting: *"Each answer carries a scento_page link and a
cite line, 'Scento Perfume API, scento.com'. Link the page so readers can go
deeper."* — https://www.scento.com/developers