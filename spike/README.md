# Spike S — similarity math + golden set (throwaway, never deployed)

> Work happens on the raw Parfumo CSV (`data/raw/`, gitignored) with a standalone
> tsx script. Pure functions live in `src/` so they can move into
> `packages/domain` without rewriting.

## Question (Given / When / Then)

| # | Spike | Validates |
|---|-------|-----------|
| 001 | Deterministic similarity on Parfumo data | Given 58k perfumes with notes+accords, when I run the cosine formula, then neighbors are plausible for perfumes I know and golden "very_similar" pairs rank near the top |

## Run

```bash
pnpm install
pnpm similar "Perfume Name" [--brand "Brand"] [--top 10] [--weights a,n,f,d]
pnpm eval [--weights a,n,f,d]        # golden set metrics
pnpm test                            # 30 vitest unit tests
```

## The math (plain words)

- **Cosine similarity** — think of each perfume as a point in a big
  many-dimensional space where every dimension is a note (iris, musk,
  sandalwood…) and its coordinate is how strongly that note is present. Two
  perfumes are similar if their points point in roughly the same direction;
  cosine measures the *angle* between the two arrows (1 = same direction,
  0 = unrelated). It ignores how long the arrow is, so a perfume with 5 notes
  and one with 15 can still score 1 if they share the same 5.
- **TF-IDF note weighting** — "TF" balances a note's *frequency in the
  perfume* (here: position-weighted presence — base 1.0, heart 0.8, top 0.5,
  because top notes vanish in minutes). "IDF" down-weights notes that appear
  in *every* perfume: `musk` is in 23% of the catalog, so it says almost
  nothing about a match; `osmanthus` in ~0.1% says a lot. Weight =
  position × idf, so a shared rare base note dominates a shared common one.

## Formula

```
sim = 0.40·cos(accords) + 0.30·cos(notes) + 0.15·familySim + 0.15·dimSim
      × min(completenessA, completenessB)
```

Design decisions, all unit-tested:

- **Missing ≠ dissimilar.** An empty note/accord block contributes a neutral
  **0.5** (unknown), never 0 (would claim "maximally different"). The
  completeness penalty — not the cosine — carries the "we know little" signal.
  Self-comparison with unknown family/dims = 0.85, not 1: that is intended.
- **Family**: the CSV has no family column → derived from the first
  family-like accord (floral/woody/citrus/oriental/gourmand/aquatic/chypre/
  fougère). No family on either side → neutral 0.5; different families → 0.25.
- **Dimensions**: mean of hand-made accord loadings, 2 axes
  (fresh↔warm, clean↔sensual), ~10 accords per axis. Both-missing → neutral.
- **Completeness** = 0.5·min(1, #notes/10) + 0.5·(has accords).
- Observed fix: **no accord strengths in the data** → presence = 1 per the brief.

## Golden set

25 pairs in `golden.json` — well-known perfumes, labels are **my guesses**
(some are wrong — that's the point; review and relabel). Notable data-driven
substitutions: Hermès is absent from the scrape entirely; "No. 5" is spelled
"N 5"; the Oud Wood row is vandalized ("Zorplox", "Chlorine", "Dust") so the
oud pair was replaced with the verified clone pair **Green Irish Tweed ↔
Cool Water**.

## Results (58,789 perfumes after dedupe)

| weights (acc/nt/fam/dim) | very top10 | very mean rank | not mean rank | gap |
|---|---|---|---|---|
| 0.40 / 0.30 / 0.15 / 0.15 (default) | 2/8 (25%) | 2,014 | 24,123 | 12× |
| 0.30 / 0.45 / 0.125 / 0.125 | 2/8 (25%) | 3,003 | 25,422 | 8.5× |
| 0.50 / 0.20 / 0.15 / 0.15 | 2/8 (25%) | 1,817 | 23,329 | 12.8× |
| 0.35 / 0.35 / 0.15 / 0.15 | 2/8 (25%) | 2,305 | 24,275 | 10.5× |

Per-pair (default): N°5 EDP↔N°5 EDT **rank 1**, Luna Rossa Carbon↔Sauvage
**rank 1**, Green Irish Tweed↔Cool Water **rank 23**, Black Opium↔La Vie Est
Belle **rank 68**, Aventus↔Explorer **rank 130**, Sauvage EDT↔Bleu EDT **rank
210**. The engine ranks "very similar" at the top ~0.1–0.4% of 58k and "not"
at the bottom 60% — separation is real and weight-stable.

**Top-10 target (70%) not met** — and likely unreachable at this scale with
these labels, because:
- top-10 at 58k rows is 0.017% of the catalog; the plan's 70% target assumed
  the app's few-thousand curated seed, not a 58k dump;
- two pairs are data-crippled: *Sauvage EDT has zero notes in the whole
  scrape* (ranks on accords alone), and Dior Homme Intense's only note-bearing
  row is a re-release listing;
- one pair (Sauvage↔Bleu) is simply less similar than my label claimed — the
  engine may be right and my guess wrong. Relabel and re-run: `pnpm eval`.

## Verdict: **PARTIAL — formula direction VALIDATED, target not met at dump scale**

### What worked
- Similarity separates similar from not-similar cleanly (10–13× mean-rank gap),
  robust to weight changes. Neighbors are genre-plausible (Eau Sauvage → citrus
  chypre classics; GIT → Cool Water; Black Opium → La Vie Est Belle).
- Deterministic explanations work: shared notes + rarer-notes-first + dimension
  deltas, derived straight from the math.
- The resolver (fuzzy match) survives Parfumo's hideous names after: exact
  name-tie bonus, brand/year/concentration suffix exclusion, diacritic
  stripping (NFD), token-order-insensitive dedupe.

### What didn't
- 70% top-10 at 58k scale / with guessed labels (see above).
- Notes coverage is the ceiling: only 52.5% of rows have any notes; anchors
  without notes collapse to accord-only ranking (all neighbors tied ~0.425).
- Accord presence (no strengths, 22 names) is coarse — 5 accords as 5 bits.
- Some rows are poisoned jargon ("Zorplox", "Sewer", "Foulness", "Filth").
- Dedupe by (brand, name) still leaves *perfume-line* duplicates unmerged
  (EDT/EDP/Parfum rows of one fragrance are separate products with separate
  data — right for the app, costly for eval anchors).

### M1 implications (the real payoff)
1. **Curated rows, not raw scrape**: every seeded perfume needs 1 canonical
   row with full notes from a reviewed source; scapegoat junk like "Zorplox"
   must be rejected at ingest, not filtered at runtime. `suspicious-notes`
   review is a requirement, not a nice-to-have.
2. **Vocabulary**: 3,997 raw note names collapse modestly with NFD + 3 aliases
   (waterlily, sourmilk, ambrox); near-dupe scan showed clove/clover,
   peach/pear blossom, mandarin variants are real distinct notes — auto-merge
   would corrupt similarity. Alias table needs human eyes (plan already says
   this; now it's evidence, not theory).
3. **Completeness honesty** stays in the UI: "limited data" for note-less
   rows is exactly what the penalty encodes.
4. **Position weights + TF-IDF are the differentiator** — keep them in M3 as-is;
   family from accords is disposable (real family table in M1 replaces it).
5. Golden pair labels should be **re-labeled by a human** (you) before M3
   tuning trusts them; the harness survived and reruns in seconds.