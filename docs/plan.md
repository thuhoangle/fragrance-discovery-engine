# Fragrance Discovery Engine — Product & Technical Plan

## Context

Solo side project for a frontend/design engineer (~1–2 yrs) who wants to grow into product + AI engineering. Constraints locked from Q&A:

- **Audience:** me + a few invited friends (real multi-user, invite-only)
- **Commercial:** no — portfolio/learning only (opens up non-commercial datasets)
- **Platform:** web first — revised to **Vite SPA + small Hono API**, **Tailwind + shadcn/ui**, **Vercel**, multi-provider LLM (Claude + cheap tier)
- **Pace:** ~5–8 hrs/week

Legend used below: **[F]** verified fact · **[A]** assumption to validate · **[R]** recommendation.
Not legal advice — anything marked as a licensing risk is worth a 10-min check before relying on it.

> Note: this repo (`hconfig`) is a dotfiles repo. The project should live in a new repo; nothing here gets modified.

---

## 1. Product Definition

**Target users**
- Primary: hobbyist fragrance wearers with 5–50 bottles/samples who already know a few notes but can't articulate *why* they like what they like.
- Secondary: curious beginners who know 2–3 perfumes they love and want "more like this, but…".
- Not targeting: perfumers, retailers, collectors who need price/batch tracking.

**Core problem.** Existing sites (Fragrantica, Parfumo) are encyclopedias + forums. They answer "what's in X?" but not "what do *I* like, and what should I try next — and why?". Personal experience (longevity on *my* skin, what I reached for in summer) lives in people's heads or notes apps.

**Value proposition.** *"Your fragrance taste, made visible."* A personal wardrobe that learns from how you actually wear things, plus a discovery engine that explains its recommendations in terms of your own history.

**Challenge to the vision (be honest early):**
1. **Cold start.** "Understand my preferences" needs data. With 3 rated perfumes there's nothing to understand. → Onboarding must collect 8–10 quick ratings from a curated starter set.
2. **Dataset coverage is the product ceiling.** A 200-perfume DB will feel small for "discovery". → Curate *around your group's taste neighborhood*, and let users add missing perfumes (pending review).
3. **"Stronger projection" queries need performance data you won't have.** Projection/longevity aren't in reliable public data and your user group is tiny. → Treat as "your logged data, else unknown", never invent it.
4. **Layering prediction has low validity.** No dataset of "A + B smells like C" exists. The valuable part is *logging and comparing real experiments*, not the prediction.

**Key user journeys (MVP-relevant first)**
1. **Onboard:** sign in via invite → rate 8–10 starter perfumes (love / like / meh / dislike) → see first "taste map".
2. **Build wardrobe:** search a perfume → add as owned / sample / tried / wishlist → optionally log a wear (date, weather, occasion, longevity, projection, rating, note).
3. **Find similar:** open a perfume → "Similar" panel with ranked neighbors + *why* (shared accords/notes, key differences).
4. **Explore visually:** open the scent map → see your wardrobe as highlighted points in fresh↔warm / clean↔sensual space → click empty regions to see what lives there.
5. *(Post-MVP)* **Ask in words:** "like Eau Duelle but less vanilla" → parsed into a structured query → ranked results with explanations.
6. *(Post-MVP)* **Layering lab:** pick 2 perfumes → see deterministic compatibility + clearly-labeled AI guess → wear it → log the real result → compare combos.

---

## 2. Product Scope

### MVP (Milestones M0–M4, ~4 months at your pace)
- Invite-only auth, user profile
- Curated reference dataset (~150–300 perfumes) with notes, accords, families, provenance
- Ingestion pipeline (CSV/JSON → validated → DB) — no hardcoded frontend data
- Wardrobe (owned/sample/tried/wishlist) + wear logs + personal ratings
- Traditional filters (family, accords, notes, concentration)
- Deterministic similarity ("more like this") with explanations
- Scent map (interpretable 2D axes) + side-by-side comparison view

### Postpone (post-MVP, in order)
1. Preference profile + personalized ranking (M5)
2. Natural-language discovery: LLM query parser + embeddings hybrid search (M6)
3. Layering lab (M7)
4. Note evaporation timeline, similarity "galaxy" (UMAP), evaluation harness polish (M8)

### Do NOT build yet
- Scraping Fragrantica/Parfumo/Basenotes (ToS — see §7)
- Collaborative filtering / "users like you" (needs hundreds of active users)
- Chat UI / agent that "talks about perfume" (expensive, unfocused, hallucination-prone)
- Social feed, public reviews, follower graph
- Prices, retailers, affiliate links
- Mobile app (later: Expo client on the same API is a nice M9)
- Bottle image recognition, fine-tuned models, microservices, queues, separate backend service

---

## 3. Technical Architecture

### Stack decisions (with trade-offs)

| Layer | Pick [R] | Why | Main alternative & why not (now) |
|---|---|---|---|
| App | **Vite + React + TS SPA**, TanStack Router + TanStack Query | Invite-only app → no SEO/SSR need. Lighter, faster dev loop, no RSC caching mental model. Forces an *explicit* client/server boundary — better backend learning | Next.js: built-in server (Actions/route handlers), but heavier and blurs where code runs |
| API | **Small Hono app in `api/`**, deployed as serverless functions on the same host | Only for things that can't run in the browser: AI calls (keys), admin ingest triggers, budget caps. Same Node/TS → shares `domain/` package trivially | Supabase Edge Functions: works, but Deno runtime makes sharing `domain/` with the Vite app fiddly |
| Styling / UI | **Tailwind + shadcn/ui** | shadcn components *are* Tailwind classes on top of headless primitives (Radix/Base UI), copied into your repo. Using it with StyleX means rewriting every component's styles — you'd lose the whole point of shadcn. Do your design-engineering work in the **theme layer** (CSS variables for color/radius/type in shadcn's theme) and in the custom viz components, not in rebuilding buttons | StyleX: typed tokens are nice, but no shadcn compatibility; revisit only if you ever build your own component library from scratch |
| DB | **Postgres via Supabase** | Postgres is the most transferable backend skill; Supabase bundles auth, RLS, pgvector, storage; you've used it | **Neon + Drizzle + Auth.js**: more "assemble it yourself" learning, but 3 services + more glue. **Convex/Firebase**: fast, but non-relational thinking and lock-in — undermines the data-modeling goal |
| Auth | **Supabase Auth (magic link) + invite allowlist table** | Built-in, ties into RLS | Clerk: nicer UI, but splits identity from DB policies |
| Authz | **Row Level Security (RLS)** | Enforced in the DB, not just the UI — real security learning | App-level checks only: easy to forget one |
| Migrations | **Supabase CLI SQL migrations + generated TS types** | You learn actual SQL; types flow to the frontend | Drizzle ORM: nice DX, but bypasses RLS when connected as service role — confusing combo for a first backend |
| Vectors | **pgvector (in the same Postgres)** — from M6 | No extra vector DB to run | Pinecone etc.: unnecessary at <10k rows |
| LLM | **Provider-agnostic `ai/` interface, two adapters:** (1) **Claude API** small tier (Haiku-class) — quality baseline, reliable tool-use JSON; (2) **cheap tier** — Gemini Flash-Lite, DeepSeek Flash-class, or small open models (Mistral/Qwen/Llama) via **OpenRouter** (one key, many models) or Groq. Local **Ollama** for free dev loops | Query parsing is a narrow, flat-schema task → cheap models usually suffice. Pick per-task by running the 30-query eval on each; default to cheapest that hits ≥85% | Single provider: simpler but no cost lever. Prices move monthly — compare on official pricing pages, not blog roundups |
| Embeddings | **A hosted embedding API** (e.g. Voyage or OpenAI small embedding model) — Anthropic doesn't offer embeddings | Pennies for a few thousand docs | Local models: ops overhead |
| Viz | **SVG + D3 (scales/zoom/force) + Framer Motion**; Canvas/WebGL (regl or r3f) only if >2–3k points | Design-engineering muscle; SVG is easiest to make interactive & accessible | Chart libs (Recharts): exactly the "charts in cards" you want to avoid |
| Hosting | **Vercel (Hobby) + Supabase free** | With Vite + Hono both hosts work. Vercel is less work: zero-config Vite detection, `api/` folder → functions, Hono has a first-class Vercel adapter, good preview deploys + function logs. Hobby is non-commercial — matches your scope | **Netlify**: equally capable (Hono adapter, previews); pick it only if you prefer its UI/redirects. No decisive difference — don't spend time here. [A] Supabase free projects pause after inactivity — fine for friends-only |
| Tests | **Vitest** (domain logic), **Playwright** (3–5 key flows), **RLS tests** (two-user script) | See §Testing | — |

### High-level architecture

```mermaid
flowchart LR
  subgraph Browser[Vite SPA on Vercel CDN]
    UI[React UI + Viz<br/>shadcn/Tailwind, SVG / D3 / Motion]
    TQ[TanStack Query<br/>supabase-js reads/writes under RLS]
    DOMC[domain/ pure TS<br/>similarity, explain, axes]
  end
  subgraph Fn[Hono API on Vercel functions]
    RH[/api/ai/*, /api/discover, /api/admin/*/]
    DOM[domain/ shared package]
  end
  subgraph Supabase
    PG[(Postgres<br/>reference + user + ai tables<br/>RLS, pgvector)]
    AUTH[Auth]
  end
  subgraph Offline[scripts/ run locally]
    ING[Ingestion & normalization]
    PRE[Precompute: features, axes,<br/>neighbors, embeddings]
  end
  LLM[(LLM API)]
  EMB[(Embedding API)]

  UI --> TQ & DOMC
  TQ --> PG
  UI --> RH
  RH --> DOM
  RH --> PG
  UI --> AUTH
  RH --> LLM
  ING --> PG
  PRE --> PG
  PRE --> EMB
```

### Responsibilities
- **Frontend (Vite SPA):** interaction, viz, optimistic UI, form state. Reads/writes user data **directly via supabase-js** — safe because RLS enforces ownership in the DB. At seed scale (≤ few k perfumes) the SPA can download feature vectors once and run similarity client-side (instant, no server).
- **API (Hono functions):** only what must not run in the browser — LLM/embedding calls (keys), budget caps, admin ingest/approval with the service role. Validates the user's Supabase JWT on each request.
- **`domain/` (pure TS package, no framework, no DB):** feature vectors, similarity, explanation diffing, preference profile, axis projection. *The most important architectural boundary* — unit-testable, shared by SPA, API, scripts, and a future Expo app.
- Repo shape: pnpm workspace — `apps/web` (Vite), `apps/api` (Hono), `packages/domain`, `scripts/`, `supabase/` (migrations).
- **`scripts/` (offline):** ingest, validate (zod), normalize vocab, precompute derived data. Run manually; no cron/queues needed.
- **Postgres:** source of truth, RLS for user data, read-only reference data for normal users.

---

## 4. Database Design

### Design principles (why the schema looks like this)
1. **Three data "zones":** *Reference* (facts about perfumes, read-only to users), *User* (subjective, owned by a user, RLS), *Derived/AI* (computed or generated; always regenerable, always labeled).
2. **Provenance on every fact row.** `fragrance_notes`, `fragrance_accords` carry `source_id` + `confidence`. Two sources can disagree; you can show/choose.
3. **Missing ≠ zero.** Nullable columns + explicit `position = 'unspecified'` for flat note lists; `confidence` for uncertain values; `data_completeness` derived score so UI can say "limited data".
4. **Controlled vocabularies** (notes, accords, families) as tables with aliases — free-text "bergamot"/"Bergamot oil"/"bergamote" must collapse to one ID or similarity breaks.
5. **Extensibility without EAV hell:** add new *kinds* of facts as new join tables; keep a `extra jsonb` escape hatch on `fragrances` for rarely-queried attributes.
6. **Many users, one perfume:** user tables reference `fragrance_id`; nothing user-specific lives on `fragrances`.

### ERD (initial)

```mermaid
erDiagram
  %% ---------- Reference zone ----------
  SOURCES ||--o{ FRAGRANCE_NOTES : provides
  SOURCES ||--o{ FRAGRANCE_ACCORDS : provides
  SOURCES ||--o{ FRAGRANCES : "first imported from"
  BRANDS ||--o{ FRAGRANCES : makes
  FAMILIES ||--o{ FRAGRANCES : "primary family"
  FRAGRANCES ||--o{ FRAGRANCE_PERFUMERS : ""
  PERFUMERS ||--o{ FRAGRANCE_PERFUMERS : ""
  FRAGRANCES ||--o{ FRAGRANCE_NOTES : has
  NOTES ||--o{ FRAGRANCE_NOTES : ""
  NOTES ||--o{ NOTE_ALIASES : ""
  NOTES }o--o| NOTES : "parent (rose -> floral)"
  NOTES ||--o{ NOTE_ACCORD_MAP : "contributes to"
  ACCORDS ||--o{ NOTE_ACCORD_MAP : ""
  FRAGRANCES ||--o{ FRAGRANCE_ACCORDS : has
  ACCORDS ||--o{ FRAGRANCE_ACCORDS : ""

  %% ---------- Derived / AI zone ----------
  FRAGRANCES ||--o{ FRAGRANCE_FEATURES : "derived vector + axes"
  FRAGRANCES ||--o{ FRAGRANCE_EMBEDDINGS : "M6"
  AI_GENERATIONS }o--o| PROFILES : "requested by"

  %% ---------- User zone (RLS) ----------
  PROFILES ||--o{ WARDROBE_ITEMS : owns
  FRAGRANCES ||--o{ WARDROBE_ITEMS : ""
  PROFILES ||--o{ WEAR_LOGS : writes
  FRAGRANCES ||--o{ WEAR_LOGS : ""
  PROFILES ||--o{ RATINGS : gives
  FRAGRANCES ||--o{ RATINGS : ""
  PROFILES ||--o{ LAYERING_EXPERIMENTS : runs
  LAYERING_EXPERIMENTS ||--o{ LAYERING_COMPONENTS : ""
  FRAGRANCES ||--o{ LAYERING_COMPONENTS : ""
  LAYERING_EXPERIMENTS ||--o{ LAYERING_RESULTS : "real outcomes"
  LAYERING_EXPERIMENTS ||--o{ AI_GENERATIONS : "predictions (labeled)"
  PROFILES ||--o{ FRAGRANCE_SUBMISSIONS : "suggests missing perfumes"

  FRAGRANCES {
    uuid id PK
    uuid brand_id FK
    text name
    text slug UK
    text concentration "EDT|EDP|parfum|extrait|cologne|null"
    int release_year "nullable"
    text marketed_gender "label only, NOT a similarity feature"
    uuid primary_family_id FK
    text description "nullable, licensed/own text only"
    text status "active|pending|merged"
    uuid first_source_id FK
    jsonb extra
  }
  NOTES {
    uuid id PK
    text name UK
    uuid parent_id FK "hierarchy for partial matches"
    text category "citrus|floral|woody|..."
  }
  FRAGRANCE_NOTES {
    uuid fragrance_id FK
    uuid note_id FK
    text position "top|heart|base|unspecified"
    uuid source_id FK
    real confidence "0-1"
  }
  FRAGRANCE_ACCORDS {
    uuid fragrance_id FK
    uuid accord_id FK
    real strength "0-1, nullable"
    text method "sourced|derived_from_notes|manual"
    uuid source_id FK
  }
  NOTE_ACCORD_MAP {
    uuid note_id FK
    uuid accord_id FK
    real weight "curated: vanilla->sweet 0.9, ->gourmand 0.7"
  }
  SOURCES {
    uuid id PK
    text name
    text kind "manual|api|dataset|user_submission"
    text license
    text url
    timestamptz retrieved_at
  }
  FRAGRANCE_FEATURES {
    uuid fragrance_id PK
    jsonb vector "sparse accord/note weights"
    real fresh_warm "-1..1"
    real clean_sensual "-1..1"
    real light_heavy "-1..1"
    real completeness "0-1"
    text algo_version
  }
  FRAGRANCE_EMBEDDINGS {
    uuid fragrance_id FK
    text model
    text text_hash
    vector embedding
  }
  WARDROBE_ITEMS {
    uuid id PK
    uuid user_id FK
    uuid fragrance_id FK
    text status "owned|sample|decant|tried|wishlist|sold"
    date acquired_on
  }
  WEAR_LOGS {
    uuid id PK
    uuid user_id FK
    uuid fragrance_id FK
    timestamptz worn_at
    real temp_c "nullable"
    text season
    text occasion
    int sprays
    real longevity_hours
    int projection "1-5"
    int rating "1-5"
    text notes
  }
  RATINGS {
    uuid user_id FK
    uuid fragrance_id FK
    int score "-2..+2 (dislike..love)"
    text_array perceived_tags "user's words: 'soapy', 'mysterious'"
  }
  AI_GENERATIONS {
    uuid id PK
    text kind "query_parse|layering_prediction|explanation"
    text input_hash
    text model
    text prompt_version
    jsonb output
    uuid user_id FK
    timestamptz created_at
  }
  LAYERING_RESULTS {
    uuid id PK
    uuid experiment_id FK
    timestamptz worn_at
    int rating
    text perceived_character
    text notes
  }
```

**Notes on specific choices**
- `RATINGS` (one per user×perfume, the "overall verdict") is separate from `WEAR_LOGS` (many per user×perfume, contextual). Profile math uses ratings; seasonality/longevity insights use logs.
- `marketed_gender` is stored because it's a fact about marketing, but excluded from similarity (it's a marketing label, not a scent property).
- `FRAGRANCE_FEATURES.algo_version` lets you change the similarity math and recompute without guessing what's stale.
- `AI_GENERATIONS` is the *only* place model output lives. Nothing an LLM produces is ever written to reference tables. `input_hash` doubles as a cache key.
- `FRAGRANCE_SUBMISSIONS` = users propose missing perfumes; you (admin role) approve into reference tables with `source.kind = user_submission`.
- RLS: reference tables `select` for authenticated users, writes only via service role/admin; user tables `user_id = auth.uid()` for all ops. Friends-only sharing of wardrobes can be a later policy.

---

## 5. Discovery & Recommendation Engine

### Stage 1 (MVP): deterministic, explainable similarity

**Per-fragrance feature vector** (computed in `domain/`, cached in `fragrance_features`):
- **Accords** — strength 0–1. If a source gives none, *derive* them from notes via curated `NOTE_ACCORD_MAP` (method=`derived_from_notes`). This mapping (~200–300 common notes) is a small, high-leverage hand-built artifact.
- **Notes** — TF-IDF-style weighting: rare notes (e.g. "osmanthus") say more than ubiquitous ones ("musk", "bergamot"). Position weight: base 1.0, heart 0.8, top 0.5, unspecified 0.7 — base/heart define the long wear experience; top notes vanish in ~15 min. Note hierarchy gives partial credit (rose vs. damask rose = high, rose vs. jasmine = small "floral" credit).
- **Family** — family match + a hand-made family adjacency matrix (woody-amber is closer to amber than to citrus).
- **Dimensions** — fresh↔warm, clean↔sensual, light↔heavy: each a weighted sum of accord strengths with curated loadings (citrus −0.9 on fresh↔warm, vanilla +0.8, etc.). Interpretable by construction.

**Score**
```
sim(a,b) = 0.40·cos(accords) + 0.30·cos(notesTFIDF) + 0.15·familySim + 0.15·(1 − dimDist/maxDist)
          × completenessPenalty(min(a.completeness, b.completeness))
```
Starting weights are a guess **[A]**. Tune them against a **golden set**: 20–30 pairs you and friends label "very similar / somewhat / not" — then check rank agreement after each tweak. This is your first eval harness and the most valuable learning artifact in the project.

**Compute strategy.** At ≤ a few thousand perfumes, load all feature vectors in memory server-side and score on request (milliseconds). Only add a `fragrance_neighbors` precomputed top-50 table if it gets slow. No search engine needed.

**Filters** are plain SQL `WHERE`s over join tables (with indexes on `fragrance_accords(accord_id)`, `fragrance_notes(note_id)`), then similarity reranks the filtered set.

### Explanations (deterministic, no LLM)
Because the score is a sum of parts, explanations fall out of the math:
- "**Shares:** iris, musk, powdery accord (contributes 62% of match)"
- "**Differs:** warmer (+0.3 fresh↔warm), adds leather, lacks aldehydes"
- "**Data note:** limited accord data for this perfume"

Render as structured UI (chips, diverging bars), not prose. Optional later: an LLM rewrites the structured diff into one friendly sentence — never inventing facts not in the diff.

### Stage 2 (M5): personal preferences
- **Taste vector** = Σ (rating_score × fragrance_vector) over rated perfumes, normalized; wishlist = small positive weight; recency decay optional. Negative ratings push away ("you tend to dislike heavy oud").
- **Personalized rank** = `α·querySim + (1−α)·sim(candidate, tasteVector)`, α tunable per screen ("similar to X" ≈ 0.8, "for you" ≈ 0.2).
- **Insights** come from the same math: top contributing accords in the taste vector, and from wear logs (e.g. "you reach for citrus when it's > 28 °C").
- Explain with provenance: "matches your love of iris (Iris Poudre, Fleur de Peau)".

### Stage 3 (M6): natural language → hybrid search
The LLM is a **parser**, not a recommender:
1. LLM (small model, structured output) turns text into a typed query:
   `{ anchor: "Eau Duelle", adjust: [{accord:"vanilla", dir:"less"}], context: {season:"summer", time:"day"}, constraints: {projection: ">=avg"}, vibe: "feminine, mysterious" }`
2. Anchor names are resolved to DB IDs by **deterministic fuzzy match** (trigram `pg_trgm`), not by the LLM. Unresolved → ask user to pick.
3. `adjust` = vector arithmetic on the anchor's feature vector (reduce vanilla weight, renormalize).
4. `context` → mapped to dimension targets (hot daytime → fresher, lighter) and wear-log stats where present.
5. `vibe` → **embedding search** over a generated descriptor text per perfume ("Warm, powdery iris-musk scent, skin-like, soft sillage…" built from structured data + curated descriptors).
6. Final score = blend of (1)–(5); explanation = same structured diff as Stage 1 plus "matched vibe: mysterious".

Why hybrid: embeddings alone handle "mysterious" but are bad at "less vanilla" and constraints; structured logic is the opposite. Caveat: embeddings over note lists mostly capture vocabulary, so the descriptor text quality matters more than the embedding model.

Honesty rule: if a constraint can't be evaluated (projection with no logs), the UI says so instead of silently ignoring it.

---

## 6. AI Strategy

| Feature | Approach | Why |
|---|---|---|
| Filters, wardrobe, logs, stats | **Deterministic** | Plain CRUD + SQL |
| Similarity + explanation | **Deterministic** (vectors, cosine, TF-IDF) | Explainable, testable, free |
| Dimensions / scent map axes | **Deterministic** (curated loadings) | Interpretable; PCA/UMAP later as a second view |
| Preference profile | **Deterministic** (weighted vector) | Few data points — ML would overfit |
| Note → accord derivation, vocab normalization | **Deterministic + curated tables**; LLM may *suggest* alias merges offline for you to approve | Vocabulary is foundational; must be reviewed |
| "Vibe" / mood matching | **Embeddings** | Semantic closeness of words |
| NL query → structured query | **LLM (small model, structured output)** | Language understanding is the one thing rules can't do well |
| Layering narrative | **LLM, labeled "AI guess"**, grounded on both perfumes' structured data + the deterministic compatibility result | Speculative by nature; must be visibly separate from user results |
| Explanation phrasing (optional) | **LLM rewrite of structured diff** | Polish only, can be turned off |

**Architecture:** one `ai/` module on the server with a narrow interface per task (`parseQuery(text) → ParsedQuery`, `layeringNarrative(input) → Narrative`). Each: versioned prompt, zod-validated output, retries on invalid JSON, cache by `input_hash` in `ai_generations`, fallback to non-AI UI if it fails.

**Cost & reliability**
- Embeddings: one-time per perfume (a few thousand short docs → negligible cost) **[A — confirm current pricing]**; re-embed only when descriptor `text_hash` changes.
- LLM calls: only on NL search and layering; cached; per-user daily cap; global monthly budget env var that disables AI features when hit.
- Eval: a fixture file of ~30 queries → expected parsed JSON; run as a script on prompt changes (not CI-blocking). Hallucination guard: any perfume/note name in model output must resolve to a DB ID or it's dropped.

---

## 7. Data Acquisition Strategy

### Sources evaluated

| Source | Access | Licensing / restrictions | Quality / coverage | Verdict |
|---|---|---|---|---|
| **Fragrantica** | No official public API **[F]** | Terms forbid scraping/automated access without written permission; API only under separate agreement **[F, per third-party summary of ToS — couldn't fetch the page directly from this sandbox]**; Cloudflare-protected | Best coverage, community accord strengths, longevity/sillage votes | ❌ Don't scrape. Use only as a human reference while curating |
| **Parfumo** | No public API **[A]** | Community site; assume ToS similar | Very good, rich ratings | ❌ Don't scrape |
| **Kaggle Parfumo dataset** (used by TidyTuesday 2024-12-10) | CSV download | Scraped from Parfumo by a third party **[F]**; license not confirmed **[A]** — uploader's license can't override Parfumo's ToS | Notes, accords, ratings for many thousands | ⚠️ OK for *offline exploration/prototyping the similarity math*; don't ship as the app's reference DB |
| **FragDB "fragrance-database"** (GitHub) | Download | Labeled CC-BY-NC-4.0 **[F]**, but data originates from Fragrantica + Parfumo — same upstream issue | Includes accords + ~2.5k-note reference list | ⚠️ The **note vocabulary list** is the useful part (bootstrap your `notes` table); same caveat for perfume rows |
| **Scento Perfume API** | Free, read-only, no key; OpenAPI spec published **[F]**; ~1,400 perfumes, notes pyramids, families, similar perfumes **[F]** | No API-specific terms/rate limits found **[F]**; responses include a "cite" field. Their own comparison page ranks themselves — bias **[F]** | Smaller, curated; no accord strengths **[A]** | ✅ **Best candidate for automated ingest** — confirm terms by emailing them; attribute in UI |
| **Fragella API** | Commercial API with notes, accords %, similarity **[F]** | Pricing/free tier unverified **[A]** | Looks rich | 🔍 Check pricing; plausible paid enrichment later |
| **Wikidata** | SPARQL, CC0 **[A — license is CC0 for Wikidata generally; perfume coverage unverified]** | Free for any use | Brand, perfumer, year for well-known perfumes; few notes | ✅ Enrichment for brand/perfumer/year |
| **Brand official pages** | Manual reading | Facts (a notes list) are generally not copyrightable; descriptions/copy are. EU has database rights. | Authoritative notes, no accords | ✅ Manual curation source for facts; never copy marketing prose |
| **Your group's own logs** | — | Yours | Only source of longevity/projection/seasonality | ✅ The moat, long term |

### Recommended initial dataset strategy [R]
1. **Week 0 spike (before any UI):** pull the Kaggle Parfumo CSV *locally* to prototype similarity math and the golden set. Throwaway; never deployed. This de-risks the engine on day one.
2. **Vocabulary first:** build `notes`, `note_aliases`, `accords`, `families`, `note_accord_map` (~200–300 notes, ~30 accords, ~12 families). Bootstrap names from FragDB's note list; curate by hand.
3. **Seed perfumes (~150–300):** your group's wardrobes + their wishlists + 1–2 hops of "classics" in those neighborhoods. Sources: Scento API (if terms OK) + brand pages + Wikidata, entered via CSV/YAML files committed to the repo → ingestion script. Accords derived from notes via `note_accord_map` unless a licensed source provides strengths.
4. **Ingestion pipeline:** `raw/` (per-source dumps) → `normalize` (alias resolution, unknown notes reported, not silently dropped) → `validate` (zod) → `upsert` with `source_id` → `recompute features`. Idempotent; re-runnable.
5. **Growth:** user submissions queue + admin approve; optional paid enrichment later.

---

## 8. Implementation Roadmap (at ~5–8 hrs/week)

### Feature dependency map

```mermaid
flowchart TD
  M0[M0 Foundations<br/>auth, schema v1, CI] --> M1[M1 Vocab + ingestion + seed data]
  M1 --> M2[M2 Wardrobe, ratings, wear logs]
  M1 --> M3[M3 Similarity engine + filters + explanations]
  M3 --> M4[M4 Scent map + comparison]
  M2 --> M5[M5 Preference profile]
  M3 --> M5
  M3 --> M6[M6 NL search: LLM parser + embeddings]
  M5 --> M6
  M2 --> M7[M7 Layering lab]
  M3 --> M7
  M4 --> M8[M8 Timeline, galaxy UMAP, polish]
  classDef mvp fill:#e8f0ff,stroke:#4a6cf7;
  class M0,M1,M2,M3,M4 mvp;
```

### Milestones

| # | Milestone | Effort | Complexity | Definition of Done |
|---|---|---|---|---|
| **S** | **Spike** (parallel to M0): similarity math on Kaggle CSV in a script/notebook + 20 golden pairs | 1 wk | M | Script prints top-10 neighbors for 5 perfumes you know; ≥70% of golden "very similar" pairs rank in top-10 |
| **M0** | Foundations: pnpm workspace, Vite + TanStack Router/Query, Tailwind + shadcn/ui init with a custom theme, Hono API skeleton, Supabase project, magic-link auth + invite allowlist, schema v1 migrations, RLS, generated types, Vitest+Playwright+CI, Vercel deploy | 2 wks | M | Friend can sign in on prod; non-invited email can't; RLS test proves user A can't read user B's rows |
| **M1** | Vocabulary tables + ingestion pipeline + 150 seed perfumes + `sources` + admin review page | 3–4 wks | **H** (data work is the long pole) | `pnpm ingest` is idempotent; unknown notes reported; every fact row has a source; no perfume data in frontend code |
| **M2** | Wardrobe CRUD, ratings, wear log form, perfume detail page, onboarding rating flow | 3 wks | M | Full journey 1–2 works on mobile web; Playwright covers add-to-wardrobe + log-wear |
| **M3** | `domain/` features + similarity + explanation diff; filters; "Similar" panel | 3–4 wks | **H** | Unit tests: symmetry, self-sim=1, completeness penalty; golden-set agreement tracked in a script; explanation chips on detail page |
| **M4** | Scent map (interpretable axes, wardrobe highlighting, zoom/hover/brush), side-by-side comparison | 3–4 wks | M-H (design) | 60fps pan/zoom at seed size; keyboard-navigable; comparison shows shared/different accords visually |
| — | **MVP = S + M0–M4 ≈ 15–19 weeks** | | | |
| M5 | Taste vector, "For you", insights from logs | 2–3 wks | M | Profile changes visibly after 3 new ratings; explanations cite user's own perfumes |
| M6 | NL search: parser (LLM + zod), anchor resolution (pg_trgm), embeddings + pgvector, hybrid ranker, cost caps | 4 wks | **H** | 30-query eval ≥ 85% correct parses; zero hallucinated perfume IDs; budget cap verified |
| M7 | Layering lab: experiments, deterministic compatibility (shared/clashing accords, dimension blend), labeled AI narrative, result logging + compare | 3–4 wks | M-H | Predictions and real results visually distinct; can compare ≥3 combos |
| M8 | Note evaporation timeline, UMAP "galaxy" (precomputed offline), polish | 3+ wks | M | — |

### Prioritized backlog (top → bottom)
1. Spike similarity on throwaway data + golden set
2. Schema v1 + RLS + invite auth
3. Vocabulary + note→accord map
4. Ingestion pipeline + 150 seed perfumes
5. Perfume detail page
6. Wardrobe + ratings + onboarding
7. Similarity + explanations
8. Filters
9. Scent map
10. Comparison view
11. Wear logs insights (season/temp)
12. Taste vector + "For you"
13. User submissions + admin approval
14. NL query parser
15. Embeddings + hybrid search
16. Layering lab
17. Timeline + galaxy viz

### Testing strategy
- **Domain unit tests (Vitest)** — the bulk: similarity properties, TF-IDF, dimension projection, explanation diff, profile math. Pure functions → fast.
- **Golden-set script** — ranking quality metric, run on every weight change (not a pass/fail test; track the number).
- **RLS tests** — script with two test users hitting Supabase; must fail cross-user reads/writes.
- **Ingestion tests** — fixture files with typos/aliases/missing fields → expected normalized output.
- **Playwright** — 3–5 flows: sign-in, add to wardrobe, log wear, open similar, map interaction smoke.
- **LLM eval fixtures** (M6) — script, not CI-blocking.

---

## 9. Technical Risks

**Product risks**
- Dataset too small → discovery feels empty. *Mitigate:* curate around your group's taste; show "limited data" honestly; submissions queue.
- Cold start → profile meaningless. *Mitigate:* onboarding ratings; delay "insights" until ≥8 ratings.
- Friends stop logging. *Mitigate:* make logging a 10-second action (presets, last-used values, weather auto-filled later).

**Technical risks / bottlenecks**
- **Data curation time** is the long pole, not code. Timebox; seed size 150 is enough to prove the engine.
- **Vocabulary drift** (duplicate notes) silently degrades similarity. Mitigate with alias table + "unknown note" reports.
- **Weight tuning by vibes.** Without the golden set you'll never know if a change helped.
- **RLS mistakes** leak data or block everything. Test early.
- Supabase free-tier pausing [A] — fine for friends, annoying for demos.

**Expensive-to-change decisions (get these right in M0–M1)**
1. Reference vs user vs AI zone separation.
2. Controlled vocabulary + IDs for notes/accords (everything depends on them).
3. Provenance (`source_id`, `confidence`) on fact rows — painful to retrofit.
4. `domain/` as pure TS boundary — easy now, hard to extract later.
5. Auth provider (user IDs leak into every table).

Cheap to change later: embedding model (just re-embed), similarity weights (`algo_version`), LLM provider (behind `ai/` interface), viz tech.

**Validate early (first 2–3 weeks)**
- Does deterministic similarity produce neighbors *you* agree with? (Spike)
- Can you legally get ~150 perfumes with notes? (Email Scento; check Fragella pricing; test Wikidata coverage with one SPARQL query)
- Can accords derived from notes reproduce sensible accord profiles for 10 perfumes you know well?

---

## 10. Learning Opportunities

| Milestone | Skills you build | Learn before/during |
|---|---|---|
| Spike | Vectors, cosine similarity, TF-IDF, evaluation mindset | Cosine similarity intuition; what TF-IDF is (why rare terms matter); precision@k |
| M0 | Postgres basics, migrations, auth flows, RLS, CI, design tokens, monorepo | SQL joins; primary/foreign keys; what a migration is; RLS policies (`auth.uid()`); JWT verification in an API; shadcn theming via CSS variables; env/secrets handling |
| M1 | **Data modeling & normalization**, ETL, validation, provenance | Normalization (1NF–3NF in plain terms), many-to-many join tables, indexes, upserts/idempotency, zod schemas, licensing basics |
| M2 | Client-direct DB access under RLS, optimistic UI, form design, mobile-web UX | TanStack Query mutations/invalidation; Postgres functions (RPC) for multi-table writes as transactions |
| M3 | Algorithm design, explainability, testable architecture | Pure-function domain layer; property-based testing idea; feature weighting |
| M4 | **Design engineering**: data-driven interactive viz, motion, accessibility | D3 scales/zoom/quadtree hit-testing; SVG vs Canvas trade-off; reduced-motion & keyboard access for viz |
| M5 | Lightweight personalization / recsys thinking | Content-based vs collaborative filtering (and why you're doing content-based) |
| M6 | **AI product engineering**: structured outputs, embeddings, hybrid search, evals, cost control | Tool use / JSON schema outputs; embeddings & vector indexes (HNSW) in pgvector; pg_trgm fuzzy matching; prompt versioning; eval sets |
| M7 | Uncertainty UX, grounding LLM output, separating prediction from fact | Grounded generation; how to label confidence in UI |
| M8 | Dimensionality reduction, perf for large viz | PCA vs UMAP (offline in a script); WebGL basics |

---

## Verification of this plan (what "done planning" means)
- Golden set + spike script exist and give a baseline number before M3 starts.
- Data source terms confirmed in writing (Scento) or replaced before M1 seeding.
- Schema v1 reviewed against §4 principles before first migration ships.

## Sources
- Scento Perfume API: https://www.scento.com/developers/perfume-api · comparison (self-published): https://www.scento.com/developers/perfume-apis-compared.md
- Fragella API: https://api.fragella.com/sitemap.xml · https://www.producthunt.com/p/fragella/fragella-2
- Fragrantica ToS summary (third party): https://decodo.com/scraping/web/fragrantica-scraper-api
- FragDB dataset: https://gh.r-mj.com/FragDB/fragrance-database
- TidyTuesday Parfumo data: https://rfordatascience.github.io/tidytuesday/data/2024/2024-12-10/readme.html
- Cheap structured-output model roundup (third-party, verify on official pricing pages): https://www.swfte.com/cheapest/structured-output
