# Project progress — read at session start, update before finishing

Live state ledger for the Fragrance Discovery Engine, shared across every
session and model working in this repo (Hermes, Claude Code, …). `SKILL.md`
holds standing facts; **this file holds the mutable snapshot**. Update the
date + "Current thread" whenever you change state.

Last updated: 2026-12-07 (Hermes)

## Milestones

| # | Milestone | Status | Notes / latest commit |
|---|---|---|---|
| S | Spike — similarity math + golden set | ✅ done | Verdict VALIDATED — see `spike/README.md`. Fixes `d0e89f2`; 41 tests. |
| M0 | Foundations | 🚧 in progress | Theme slice done (`15fca86`): pnpm workspace + `apps/web` (Vite 8 + React 19 + Tailwind v4 + shadcn/ui) themed with design tokens + specimen page. Remaining: ① routing + data layer (TanStack Router/Query) ② Hono API skeleton + `packages/domain` ③ Supabase schema v1 + magic-link auth + invite allowlist + RLS ④ Vitest/Playwright + CI + Vercel deploy |
| M1 | Vocabulary + ingestion + seed | ⛔ not started | Blocked on: Scento terms confirmation (email), curated vocab build |
| M2–M4 | Wardrobe/logs · similarity · scent map | ⛔ not started | |
| M5–M8 | Post-MVP (profile, NL search, layering, timeline) | ⛔ not started | |

## Current thread

- **Active (M0 slice ①, proposed):** routing + data layer on a `feat/` branch → PR. Not started yet — awaiting owner go.
- **Just finished:** spike review-fix pass — external review checked; confirmed+fixed (variant pollution, scent-line dedupe, note root-matching, resolver soft tokens, no-data flag), one claim refuted with evidence (`[1.00/1.00/1.00]` = same-line variants, not a math bug; empty→0.5 is intended).

## Open items (owner decisions)

1. **Golden labels**: `spike/golden.json` #5 (DHI↔Valentino Uomo Intense) and #6 (Acqua di Giò↔Bvlgari Aqva) are guesses; the data suggests "somewhat", not "very_similar". Relabel → `pnpm eval` in `spike/`.
2. **Scento terms email** (~10 min; unblocks M1 seeding). Check Fragella pricing alongside.
3. **Parallel session's uncommitted work**: `AGENTS.md`, `apps/web/src/components/{bloom,family-wheel,note-pyramid,quiet-link,rating,similar-panel,still}.tsx`, `apps/web/src/data.ts`, `apps/web/src/screens/` exist untracked on disk. Commit or prune when stable.
4. **PR-per-step workflow** (proposed 2026-12-07): from M0 onward, branch per milestone slice → PR → merge to `main`. Spike stays as direct commits on `main`.

## Branch / commit policy (proposed)

- M0+: `feat/<slice>` branch, one PR per slice, merge to `main` after review. Suggested split: PR ① routing + data layer, PR ② Hono API + `packages/domain`, PR ③ Supabase schema + auth + RLS, PR ④ CI + deploy.
- Never commit `spike/data/` (gitignored) or credentials.
- Two sessions can push to `main` concurrently: `git pull --rebase` before pushing; claim the active chunk in "Current thread".

## Key documents

- `docs/plan.md` — approved plan of record (source of truth)
- `docs/design-direction.md` + `docs/ui-moodboard.html` — design v0.1 (AA-audited)
- `docs/families-and-pigments.md` — families ↔ 7 pigments data-bridge decision
- `spike/README.md` — spike verdict, per-pair results, weight sweep, M1 implications