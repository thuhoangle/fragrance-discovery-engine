# Fragrance Discovery Engine

**Your fragrance taste, made visible.**

A personal app for understanding *why* you like what you like — not another perfume database. Build a wardrobe, log how you actually wear things, and get deterministic, explained recommendations plus an interactive scent map.

## Status

Planning approved. MVP = Spike + M0–M4 (~15–19 weeks at 5–8 hrs/week). See [docs/plan.md](docs/plan.md) for the full product & technical plan (schema, engine math, roadmap).

## Stack

- **Web:** Vite + React + TS SPA, TanStack Router + Query, Tailwind + shadcn/ui
- **API:** small Hono app as Vercel functions (AI calls, budget caps, admin ingest only)
- **Data:** Supabase Postgres — magic-link auth, invite allowlist, RLS, pgvector (M6), plain SQL migrations + generated types
- **Engine:** `packages/domain` — pure TS: deterministic similarity, explanations, scent axes, taste profile
- **Viz:** SVG + D3 + Framer Motion

## Repo layout

| Path | What lives there |
|---|---|
| `apps/web` | Vite SPA |
| `apps/api` | Hono API (Vercel functions) |
| `packages/domain` | Pure TS engine — no framework, no DB |
| `scripts/` | Offline: ingest, validate, precompute |
| `supabase/` | SQL migrations |
| `spike/` | Throwaway spike S: similarity prototype on the Parfumo CSV (see its README) |
| `docs/plan.md` | Approved product & technical plan |
| `PROGRESS.md` | Live project state — read at session start, update before finishing |

## Notes

- Private, invite-only, non-commercial (portfolio / learning). No license by design for now.
- Three data zones stay separate: **reference** (read-only facts), **user** (RLS-owned), **derived/AI** (regenerable, labeled). LLM output only ever lives in `ai_generations`.