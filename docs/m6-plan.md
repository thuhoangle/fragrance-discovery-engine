# M6 plan: natural-language search

Status: draft for the owner's review (2026-12-09). Nothing here is built yet.
Source: `docs/plan.md` §5 Stage 3, §6 AI strategy, §8 milestone M6.

**DoD (from plan.md):** a 30-query eval reaches ≥ 85% correct parses, zero
hallucinated perfume IDs, and the budget cap is verified.

## What exists today

- The API loads the whole corpus (~785 active perfumes) into memory per cold
  start, through the caller's JWT. Feature vectors, filters (`PerfumeFilter`:
  family, accord, note, concentration), similarity, explanations, map axes and
  the taste vector all run in `packages/domain`.
- There is **no name search** anywhere. Explore's "see perfumes in {family}"
  link always opens `aventus-creed`.
- The deployed API has no service key: it reads with the anon key + the
  caller's JWT only (`docs/VERCEL.md`).
- Per-perfume facts are accords, notes, family, concentration and release
  year. There is no projection, longevity or season data per perfume, and
  `wear_logs.temp_c` is never filled.

## Deviations from plan.md (need the owner's OK)

1. **Fuzzy match and vector search in memory, not `pg_trgm` / `pgvector`.**
   At ~800 perfumes a trigram scan and a brute-force cosine over every
   embedding take well under a millisecond in the function that already holds
   the corpus. Both stay pure and unit-testable in `packages/domain`, with no
   extension and no migration. Revisit above ~20k perfumes.
2. **Validation without zod**, unless the owner wants it. The API validates
   with hand-written parsers (`parseProfileRequest`, `parseInsightsRequest`).
   Structured outputs already constrain the model's JSON; a hand-written
   parser re-checks it the same way.

## Slices (one PR each, in order)

### ① Name search + anchor resolver (deterministic, no AI)

- `packages/domain/src/search.ts`: `resolveName(text, corpus)` returns ranked
  matches using trigram similarity over normalised `name` and `brand name`
  (accents, case and punctuation folded; "by", "eau de" noise handled).
  Returns `{ slug, score }[]` and a `confident` flag when the top match
  clearly beats the next.
- `GET /api/search/names?q=` (≤ 10 results).
- Web: a search field in the header with keyboard navigation that opens the
  detail page. Fix Explore's family link to open a filtered list.
- **DoD:** typos, missing accents and brand-only queries resolve
  ("sycomor", "creed aventus", "eau duelle"); unit tests cover ties, empty
  input and non-Latin text; Playwright covers type → pick → detail.

### ② Typed query engine (deterministic, no AI)

The engine the parser will target, usable and testable before any LLM call.

- `ParsedQuery` in `packages/domain`:
  `{ anchor?: string, adjust: { accord, dir: 'more' | 'less' }[],
  context?: { season?, time?: 'day' | 'night' }, filters: PerfumeFilter,
  vibe?: string }`.
- `runQuery(query, corpus)`:
  - Resolve the anchor with ①. An unresolved anchor returns candidates for the
    user to pick from, never a guess.
  - `adjust` is vector arithmetic on the anchor's vector: raise or lower that
    accord, then renormalise.
  - `context` maps to targets on the existing fresh↔warm axis (hot daytime →
    fresher).
  - `filters` reuse `filterPredicate`.
  - The ranking reuses `similarity`, and explanations reuse `explainMatch`,
    plus one line per adjustment ("less vanilla than Eau Duelle").
- **Honesty rule:** a constraint the corpus can't evaluate (projection,
  longevity) comes back in `unsupported` and the UI says so.
- `POST /api/search` takes a `ParsedQuery`. Web: a result list with "less X /
  more X" chips that edit the query.
- **DoD:** unit tests for adjust (lowering an accord lowers it in the top
  results), anchor-not-found, empty filters, and unsupported constraints;
  e2e covers editing a chip and seeing the results change.

### ③ LLM parser + caps + cache

- `apps/api/src/ai/parse-query.ts`: `parseQuery(text) → ParsedQuery`.
  - One call with `output_config.format` structured output. Forced
    `tool_choice` is not used, since some current models reject it.
  - A versioned system prompt that holds the vocabulary (accords, families,
    canonical notes) as a frozen prefix, so prompt caching applies.
  - The output is re-validated by a hand-written parser.
- **Hallucination guard:** every anchor, accord and note in the output must
  resolve to a corpus or vocabulary ID, or it is dropped. A refusal, invalid
  JSON or a timeout falls back to slice ② with the raw text as a name search.
- **Caps and cache:** a migration adds `ai_generations` (input hash, prompt
  version, output, tokens, user, time) and a security-definer RPC
  `ai_reserve(kind)`. The RPC checks the per-user daily cap and the global
  monthly budget, then records the call. Users get no direct access to the
  table, the same pattern as `invite_allowlist`. A cache hit by input hash
  skips the model.
  - The migration is tested on a throwaway Postgres 15.
  - The owner pushes it with `pnpm dlx supabase db push --linked --yes`.
- Web: a free-text search box. "Interpreted as" chips show the parsed query,
  and editing a chip hands over to slice ②.
- **Eval:** `scripts/eval-parser.mts` with ~30 queries and the expected
  parsed JSON, which the owner reviews.
  - It reports the share of correct parses and any unresolved IDs.
  - It spends real money, so it runs by hand with the owner's OK and is not
    part of CI.
- **DoD:** the milestone DoD above. A test proves the cap blocks the
  (N+1)th call, and the UI states the limit when it is hit.

### ④ Vibe embeddings + hybrid rank

- A descriptor text per perfume, built deterministically from its structured
  data ("warm, powdery iris-musk, skin-like…") with a `text_hash`.
  `pnpm embed` embeds only the descriptors whose hash changed.
- Store the vectors in a `fragrance_embeddings` table (`model`, `text_hash`,
  `embedding real[]`). The API loads them with the corpus and scores by
  brute-force cosine.
- Query time: embed the `vibe` phrase, then blend the vibe score with the
  structured score from ②. The explanation adds "matched vibe: mysterious".
- **DoD:**
  - Eval queries with a vibe improve over ③ without breaking the others.
  - Re-running `pnpm embed` with no changes sends zero requests.
  - The UI says when the vibe could not be scored.

## Decisions for the owner

1. **Parser model.** By the token prices below, about 400 input tokens
   (uncached) plus 150 output tokens per parse cost roughly $0.0001 on Haiku
   and $0.005 on Opus:
   - **`claude-haiku-5-5`**: $0.10 / $0.50 per million input/output tokens.
     Fast and cheap. This is what plan.md's "small model" meant.
   - **`claude-opus-5-5`**: $4 / $20. Thinking can't be turned off, so expect
     a slower search box.
2. **Embeddings.** `voyage-4-lite` ($0.02 / M tokens) or `voyage-4` ($0.06).
   Both include 200 M free tokens. The whole corpus is well under 1 M tokens,
   so embedding it is free; Voyage's Batch API does not use the free tokens.
   Voyage is called with plain `fetch`.
3. **New dependency.** `@anthropic-ai/sdk`, pinned exactly. Zod: yes or no.
4. **Cap values.** A suggested start of 30 parses per user per day and a
   global $5 per month, set by env vars.
5. **Keys on Vercel** (blocks ③ and ④): `ANTHROPIC_API_KEY` and
   `VOYAGE_API_KEY`, added by the owner with `npx vercel env add`.
6. **Deviations 1–2 above.**

## Not in M6

Layering lab (M7), the temperature insight (needs `temp_c` filled first), LLM
rewording of explanations, chat UI.
