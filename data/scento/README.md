# Scento harvest (M1)

Perfume dataset harvested from the free **[Scento Perfume API](https://www.scento.com/developers)** —
read-only, no key, open CORS. Source of the golden content the engine runs on in M1/M2.

## How to regenerate

```bash
pnpm harvest:scento        # curated 53-family-balanced seed (scripts/scento-harvest.mjs)
pnpm catalog:scento        # full public catalogue (~828 perfumes, scripts/scento-catalog.mjs)
```

Both write `data/scento/seed.jsonl` (gitignored — regenerable, so licensed data is
never committed to the repo). `catalog:scento` is the current default corpus.

### Full-catalogue mode (ground truth)

`scripts/scento-catalog.mjs` enumerates the PUBLIC catalogue — the bounded ground
truth is the site sitemap INDEX, not the search API:

1. `GET https://www.scento.com/sitemap.xml` → find every `products-N.xml` sitemap
   (67 today) — the only namespace that carries the real catalogue slugs.
2. Union `https://www.scento.com/sitemap/products-*.xml` `/perfumes/<slug>` URLs
   (1714 unique slugs today; sitemaps repeat URLs, dedupe by slug).
3. `GET /perfumes/{slug}` → normalized portrait; SKIP responses whose `detail`
   is a not-found block (`{query, found, suggestions}`) — ~778 of the 1714
   product SLUGS are public web pages the API does not serve.
4. `GET /perfumes/{slug}/neighbours` (top 10) → free **validation set** the
   engine is checked against — stored with each row.

**The corpus is ~936 perfumes with real API portraits** (all with pyramid or flat
notes, all with neighbours). Catalogue-size fact-check: product sitemaps list 1714
slugs (matches the marketing "1,500+"), the API serves portraits for 936 of them,
`/search?q=<letter>&kind=perfume` indexes only ~735, family `detail.perfumes`
counts sum to 1623 (internal DB — no member list exposed), and
`sitemap/perfume-database.xml` is a DISJOINT 828-slug namespace (different slug
strings; do NOT use it for enumeration). Flanker pairs (e.g. `sauvage-elixir` vs
`sauvage-eau-de-parfum`) are separate slugs and kept distinct.

### Curated 53-seed mode (for small balanced experiments)

`harvest:scento` pulls the 14 families' `exemplars[]` → 53 family-balanced perfumes
with notes (31 pyramid, 22 flat) + neighbours.

## Attribution

Data © Scento, used with credit per their developer FAQ. Each record carries its
`scento_page` link and the cite line **"Scento Perfume API, scento.com"**. Keep
that attribution wherever the dataset (or a derivative seed) is shipped.

Scento's own note on crediting: *"Each answer carries a scento_page link and a
cite line, 'Scento Perfume API, scento.com'. Link the page so readers can go
deeper."* — https://www.scento.com/developers
