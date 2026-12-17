# Fragrance Discovery Engine

**Your fragrance taste, made visible.**

A personal app for understanding *why* you like what you like, rather than another perfume database. Build a wardrobe, log how you actually wear things, and get deterministic, explained recommendations plus an interactive scent map.

![The scent map: about 800 perfumes placed on bright↔warm and soapy↔skin-like axes, with your wardrobe ringed](docs/evidence/m4-map/map-focused-desktop.jpg)

## What it does

### Similar perfumes, with the reason

Every perfume page lists its closest neighbours and explains each match: the notes and accords they share, how much of the score each one carries, and where the two differ.

![Aventus detail page: note pyramid on the left, similar perfumes with shared notes and differences on the right](docs/evidence/m3-explanations/similar-top-desktop.jpg)

### Discover by nudging

Start from a perfume you know, then steer with chips such as *less woody*, *more citrus* or *for summer*. The engine re-ranks and labels what changed.

![Discover page: "like Aventus" with less woody and summer chips applied, 11 results labelled no woody or still woody](docs/evidence/m6-query-engine/after-less-woody-summer-desktop.jpg)

### Your taste profile

Ratings turn into a taste vector: the families you are drawn to and the ones you steer away from, each traced back to the perfumes that caused it. Wear logs add seasonal and time-of-day patterns.

![Profile page: drawn to woody, citrus, green; steer away from sweet, gourmand, fruity, each with the rated perfumes behind it](docs/evidence/m5-profile/eleven-ratings-desktop.jpg)

### Side by side

Compare two perfumes on the scent axes, their accords and their notes.

![Comparison of two test perfumes: axis positions, accord bars and shared versus unique notes](docs/evidence/m4-map/compare-desktop.jpg)

More screenshots for each milestone live in [`docs/evidence/`](docs/evidence/).

## Status

MVP milestones M0–M5 are done: foundations, corpus ingestion, wardrobe and wear logs, similarity with explanations, scent map and comparison, preference profile. M6 (natural-language search) is in progress: name search and the typed query engine have shipped. See [docs/plan.md](docs/plan.md) for the product and technical plan, and [PROGRESS.md](PROGRESS.md) for the live state.

## Stack

- **Web:** Vite + React + TS SPA, TanStack Router + Query, Tailwind + shadcn/ui
- **API:** small Hono app as Vercel functions (AI calls, budget caps, admin ingest only)
- **Data:** Supabase Postgres with magic-link auth, invite allowlist, RLS, plain SQL migrations and generated types
- **Engine:** `packages/domain`, pure TS: deterministic similarity, explanations, scent axes, taste profile, query parsing
- **Viz:** SVG + `d3-scale`
- **Tests:** Vitest, Playwright, CI on GitHub Actions

## Repo layout

| Path | What lives there |
|---|---|
| `apps/web` | Vite SPA |
| `apps/api` | Hono API (Vercel functions) |
| `packages/domain` | Pure TS engine, no framework, no DB |
| `scripts/` | Offline: ingest, validate, precompute, eval |
| `supabase/` | SQL migrations |
| `e2e/` | Playwright specs |
| `spike/` | Throwaway similarity prototype (see its README) |
| `docs/` | Plan, design direction, milestone evidence |
| `PROGRESS.md` | Live project state |

## Running locally

```bash
pnpm install
cp .env.example .env   # fill in your own Supabase project's keys
pnpm dev               # web
pnpm api               # API
pnpm test
```

## Notes

- Invite-only and non-commercial: a portfolio and learning project. No license file, so all rights are reserved.
- Three data zones stay separate: **reference** (read-only facts), **user** (RLS-owned) and **derived/AI** (regenerable, labelled). LLM output only ever lives in `ai_generations`.
- Perfume data comes from the Scento Perfume API. Scraped sources such as Fragrantica and Parfumo are not used in the app.
