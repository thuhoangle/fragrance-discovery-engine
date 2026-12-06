# Families ↔ Pigments — the design/data bridge (M1 decision)

The design direction (v0.1) defines **seven note-family pigments** as the only
chromatic life in the UI. M1 defines the **families vocabulary** in the
database. These two must agree 1:1, or the app can never color a chip by a
family. This note records the gap, a mapping, and a recommendation. The spike
(`spike/`) proved the *engine* side; this is the *data-model* side.

## The two vocabularies (current state)

| Design pigments (7) | Spike's accord-derived families (8, provisional) |
|---|---|
| Spices | oriental · (spicy accord) |
| Gourmand | gourmand · sweet |
| White Flowers | floral |
| Animalic | (leathery · animal) |
| Woods | woody |
| Fresh | fresh · aquatic · green |
| Citrus | citrus |

Mismatch is expected and healthy — the spike families were derived from
Parfumo *accords* (a tag vocabulary), while pigments describe *scent
character*. The DB must keep one canonical families table; the question is
where the 7 pigments live.

## Recommendation: pigments are data, not CSS

1. A `families` table (M1 vocab) — curated, ~10–14 families, with
   `parent_id` for hierarchy (white flowers ⊂ floral ⊂ flowers) per plan §4.
2. A tiny `pigments` table: `id, slug, hex_light, hex_deep, sort` — seeded
   with the design doc's 7 hexes (light + AA-calibrated deep), *plus* neutral
   slots for families without their own pigment (e.g. Spices covers both
   oriental and spicy via curation, not duplication).
3. `families.pigment_id` references it. The app generates its
   `pig-<slug>` / `pig-<slug>-deep` Tailwind tokens from this table at build
   time (or ships the generated CSS committed next to the seed).
4. Result: **the palette is a seed, reviewable in SQL, regenerable, and the
   UI can never drift from the data** — "single source, consistent everywhere"
   (the design doc's own closing rule), enforced by schema instead of habit.

## Mapping proposal (for M1 curation, adjust with friends' taste)

| Pigment | Families that wear it | Notes |
|---|---|---|
| Spices | spicy, oriental, resinous | orientals are spice + amber |
| Gourmand | gourmand, sweet, creamy | |
| White Flowers | floral (white subset: jasmine, tuberose, orange blossom, lily) | rose/iris/violet are NOT white flowers — they may share the pigment or get none; decide in curation |
| Animalic | leathery, animal, musk(?) | musk is its own thing; likely shares animalic |
| Woods | woody, smoky, earthy | |
| Fresh | fresh, aquatic, green, aromatic | |
| Citrus | citrus, fruity(?) | fruity is not citrus — likely shares fresh |

Two families may share a pigment without harm (chips show the shared hue);
the *family* still has its own identity in the DB. Pigments are for the eye,
families are for the math — do not let the 7 colors constrain the taxonomy.

## Token contract (for M0 theme)

- One token per pigment, canonical hexes from the design doc:
  `pig-spices #766A70` · `pig-gourmand #D5BFA8` · `pig-whiteflower #E9D9CD` ·
  `pig-animalic #C0B6A4` · `pig-woods #7D6A56` · `pig-fresh #6C6E5D` ·
  `pig-citrus #C9BD8F`. Three are AA-darkened (host paper text on wheel
  wedges and night fills); the four light ones host ink text. Component rule:
  **pigment fills on bone always pair with a 1px ink ring** (fills alone are
  1.2–1.8:1 — decorative only).
- Stone has two tokens: `#6B6353` (bone) · `#867E72` (night), both AA
  (swap `--muted-foreground` per surface).

## Where the spike output plugs in

`spike/src/features.ts` (`FAMILY_BY_ACCORD`) becomes M3's bootstrapping
heuristic for perfumes ingested without families; it is NOT the canonical
vocabulary. M1 replaces it with the curated `families` table + optional
pigment — same shape the plan already draws.