# M6 plan: natural-language search

Status: decisions made (2026-12-09). Nothing here is built yet.

**Constraint (owner): M6 costs $0.** No paid API is called, and no key with billing is
needed. Slices ①–④ are deterministic. The LLM parser is an optional slice ⑤, built
only if the rules prove too limited and only on prepaid credit with auto-reload
off, so it can never charge more than was loaded.
Source: `docs/plan.md` §5 Stage 3, §6 AI strategy, §8 milestone M6.

**DoD (adapted from plan.md):** with the rule-based parser, a 30-query eval reaches ≥ 85%
correct parses, and no parse ever returns a perfume ID that is not in the corpus. The
budget-cap check moves to slice ⑤.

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

## Deviations from plan.md (accepted by the owner)

1. **Fuzzy matching in memory, not `pg_trgm`; no `pgvector`.** At ~800 perfumes
   a trigram scan takes well under a millisecond in the function that already holds
   the corpus. It stays pure and unit-testable in `packages/domain`, with no
   extension and no migration. Revisit above ~20k perfumes.
2. **Validation without zod.** The API validates with hand-written parsers
   (`parseProfileRequest`, `parseInsightsRequest`); `ParsedQuery` gets one too.
3. **Rules before an LLM, and no embeddings.** Natural-language parsing is rule-based,
   and "vibe" words map to accords through a curated lexicon instead of embeddings.
   Both cost nothing and are fully testable.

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
  vibes: string[] }`.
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

### ③ Rule-based parser (free)

- `packages/domain/src/parse-query.ts`: `parseQuery(text, vocab, corpus)` returns a
  `ParsedQuery`, plus the words it could not use.
  - It recognises patterns such as:
    - "like X" and "similar to X"
    - "less/more/no/without Y" and "not too Y"
    - seasons and their synonyms ("hot", "winter night"), and times of day
    - concentrations ("EDP"), and family or accord names
  - The anchor is the longest span that slice ① resolves with a confident match.
  - Accords and notes resolve through the existing vocabulary and `normalizeNote`, so
    a parse can only name things that exist. That makes "no hallucinated IDs" true by
    construction.
- Web: a free-text search box above the slice ② results.
  - "Interpreted as" chips show the parse.
  - Words the parser ignored are listed ("didn't understand: 'office-safe'"), so the
    user can rephrase or edit the chips.
- **Eval:** `scripts/eval-parser.mts` with ~30 owner-reviewed queries and their
  expected parses. It reports the share of correct parses. Running it costs nothing,
  so it also runs in CI as a Vitest suite with an 85% floor.
- **DoD:** the milestone DoD above, plus unit tests for each pattern, for negation and
  for ambiguous anchors ("Colonia" → the user picks one).

### ④ Vibe lexicon (free)

- `packages/domain/src/vibes.ts`: a curated map from mood words to accord weights,
  about 40 words to start. For example, "mysterious" → smoky, incense, oud, dark
  woods; "clean" → musk, aldehydic, citrus. It is reviewed like the note→accord map,
  and a test checks that every target accord exists in the vocabulary.
- The parser turns a recognised vibe into `adjust` entries, and the explanation says
  "matched vibe: mysterious (smoky, incense)". An unknown vibe word goes into the
  "didn't understand" list, never dropped silently.
- **DoD:** eval queries with a vibe parse correctly, and the UI reports an unknown
  vibe word.

### ⑤ Optional, later: Haiku parser (only on the owner's go-ahead)

Built only if, after friends have used ③, the rules miss too much real phrasing.

- `claude-haiku-5-5` with structured output, thinking disabled at low effort, and the
  vocabulary as a cached system prefix. It returns the same `ParsedQuery`, checked by
  the same hand-written parser and the same "must resolve" guard. Any failure falls
  back to the rule-based parse.
- **No surprise bills:**
  - The owner loads a small prepaid credit once, with auto-reload off.
  - App-side caps (a per-user daily count and a global monthly budget) stop calls
    before the credit runs out. The API has no service key, so a security-definer RPC
    writes the counters.
  - The cache (`ai_generations`, keyed by input hash) and the counters need a
    migration, tested on a throwaway Postgres 15 and pushed by the owner.
- Needs `ANTHROPIC_API_KEY` on Vercel and `@anthropic-ai/sdk` pinned exactly.

## Decisions (owner, 2026-12-09)

1. **Cost: $0.** No paid service in slices ①–④.
2. **Search runs in memory**, not in `pg_trgm` or `pgvector`.
3. **Validation is hand-written**, with no zod.
4. **The parser is rule-based first.** Haiku 5.5 is the model for the optional slice
   ⑤, and only with prepaid credit and auto-reload off.
5. **No embeddings in M6.** "Vibe" uses the curated lexicon.

Still open, for the owner when slice ③ starts: review the ~30 eval queries and their
expected parses, since they define what "correct" means.

## Not in M6

Embeddings and vector search, the layering lab (M7), the temperature insight (needs
`temp_c` filled first), LLM rewording of explanations, and a chat UI.
