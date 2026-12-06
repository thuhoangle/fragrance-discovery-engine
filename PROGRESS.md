# Project progress — read at session start, update before finishing

Live state ledger for the Fragrance Discovery Engine, shared across every
session and model working in this repo (Hermes, Claude Code, …). `SKILL.md`
holds standing facts; **this file holds the mutable snapshot**. Update the
date + "Current thread" whenever you change state.

Last updated: 2026-12-07 (Hermes)

## Milestones

| # | Milestone | Status | Notes / latest commit |
|---|---|---|---|
| S | Spike — similarity math + golden set | ✅ done | Verdict VALIDATED — see `spike/README.md`. Fixes `d0e89f2`; 41 tests. PR #1 merged → `master`. |
| M0 | Foundations | 🚧 in progress | Theme slice done (`15fca86`): pnpm workspace + `apps/web` (Vite 8 + React 19 + Tailwind v4 + shadcn/ui) themed with design tokens + specimen page. Remaining: ① routing + data layer (TanStack Router/Query) ② Hono API skeleton + `packages/domain` ③ Supabase schema v1 + magic-link auth + invite allowlist + RLS ④ Vitest/Playwright + CI + Vercel deploy |
| M1 | Vocabulary + ingestion + seed | ⛔ not started | Blocked on: Scento terms confirmation (email), curated vocab build |
| M2–M4 | Wardrobe/logs · similarity · scent map | ⛔ not started | |
| M5–M8 | Post-MVP (profile, NL search, layering, timeline) | ⛔ not started | |

## Current thread

- **PR #1 (merged):** `spike/review-fixes` → `master` — review-driven spike fixes (variant filter, scent-line dedupe, note roots, resolver soft tokens). https://github.com/thuhoangle/fragrance-discovery-engine/pull/1
- **Next up:** M0 slice ① routing + data layer — branch `thuhoangle/m0-routing` → PR (owner go, 2026-12-07). Handoff prompt for a fresh session: `docs/handoffs/m0-routing.md`.
- **Done this pass:** spike review-fix (above); default branch renamed `main` → `master`; `PROGRESS.md` ledger live; repo branch policy enforced (master PR-only + `thuhoangle/*` prefix — PR #2).

## Open items (owner decisions)

1. **Golden labels**: `spike/golden.json` #5 (DHI↔Valentino Uomo Intense) and #6 (Acqua di Giò↔Bvlgari Aqva) are guesses; the data suggests "somewhat", not "very_similar". Relabel → `pnpm eval` in `spike/`.
2. **Scento terms email** (~10 min; unblocks M1 seeding). Check Fragella pricing alongside.
3. **Parallel session's uncommitted work**: `AGENTS.md`, `apps/web/src/components/{bloom,family-wheel,note-pyramid,quiet-link,rating,similar-panel,still}.tsx`, `apps/web/src/data.ts`, `apps/web/src/screens/` exist untracked on disk. Commit or prune when stable.
4. **PR-per-step workflow** — ✅ confirmed 2026-12-07: branch per milestone slice → PR → merge to `master`. PR #1 (spike review fixes) is open as the first example.

## Branch / commit policy (confirmed)

- **Default branch: `master`** (renamed from `main` 2026-12-07 — GitHub default updated, remote `main` deleted). The parallel session still has local `main`: it must pull/merge `master` and stop pushing `main`, or a stray `main` reappears.
- **`master` is protected (2026-12-07):** PR-only merges — direct pushes blocked for everyone (admins included), force-push/delete blocked, required status check `branch-name-check / check`; auto-delete head branches on.
- **All branches except `master` must be prefixed `thuhoangle/`** (e.g. `thuhoangle/<slice>`) — supersedes the old `feat/<slice>` convention. Enforcement: repo hook `.githooks/pre-push` (install once: `git config core.hooksPath .githooks`) + CI `branch-name-check` (fails misnamed branches; blocks their PRs via the required check). Pre-policy branch `spike/review-fixes` deleted after PR #1 merged.
- One PR per slice, merge to `master` after review. Suggested split: PR ① routing + data layer, PR ② Hono API + `packages/domain`, PR ③ Supabase schema + auth + RLS, PR ④ CI + deploy.
- Never commit `spike/data/` (gitignored) or credentials.
- Two sessions can work the same branch concurrently: `git pull --rebase` before pushing; claim the active chunk in "Current thread".

## Key documents

- `docs/plan.md` — approved plan of record (source of truth)
- `docs/design-direction.md` + `docs/ui-moodboard.html` — design v0.1 (AA-audited)
- `docs/families-and-pigments.md` — families ↔ 7 pigments data-bridge decision
- `spike/README.md` — spike verdict, per-pair results, weight sweep, M1 implications