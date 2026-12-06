# Handoff — M0 slice ①: routing + data layer (TanStack Router + Query)

> Copy-paste prompt for a fresh session (any model). Goal: open PR #2 on `master`.

---

Continue the **Fragrance Discovery Engine** side project — private repo at
`~/fragrance-discovery-engine` (GitHub `thuhoangle/fragrance-discovery-engine`,
default branch **master**).

**Read first, in order — they are authoritative:**
1. `PROGRESS.md` (repo root) — the live state ledger; update "Last updated" + "Current thread" when you start and before you finish.
2. Project skill: `/Users/thuhoangle/.hermes/skills/fragrance-discovery-engine/SKILL.md` (+ `references/` files if relevant) — standing facts, workflow, pitfalls, this user's preferences.
3. `docs/plan.md` — M0 + Architecture sections for context.
4. `AGENTS.md` (repo) — short agent rules.

**Context:** solo learning project by a ~1–2 yr frontend/design engineer growing into product + AI engineering — plain explanations, no lectures; concise; replies in Vietnamese/English (either fine); **PR descriptions in Vietnamese**. Locked stack: `apps/web` = Vite 8 + React 19 + TS + Tailwind v4 + shadcn/ui, themed with the design doc's tokens (source: `apps/web/src/index.css`; design spec: `docs/design-direction.md` + `docs/ui-moodboard.html` — bone/ink/night, 7 pigments, editorial layout, "links are underlines, not buttons"). Hono API + Supabase come in later slices — **not now**. There is a **parallel session working in the same repo right now**: it has uncommitted files (`apps/web/src/components/*`, `screens/`, `data.ts`, and it is actively editing `App.tsx`/`index.css`) — **leave those untouched**; `git pull --rebase` before pushing; claim your chunk in PROGRESS.md "Current thread". PR #1 (spike review fixes) is open — do not touch `spike/`.

**Task — M0 slice ① "routing + data layer", on branch `feat/m0-routing`, then PR #2 → `master`:**
1. Install `@tanstack/react-router` (Vite plugin, file-based routing) + `@tanstack/react-query`. **Pin versions via `pnpm view <pkg> version`** (ad-hoc registry probes reported a nonexistent version before; pnpm's registry is ground truth).
2. Scaffold the route tree matching the product journeys: `/` (explore/home), `/wardrobe`, `/perfume/<id>` (detail), `/map` (scent map — the night section per design), `/onboarding` (rate 8–10 starter perfumes). Follow TanStack Router's recommended Vite conventions.
3. Each route: minimal placeholder page composed from the existing shadcn/ui components + design tokens (the specimen page in `apps/web/src/App.tsx` demonstrates the system; keep your route pages visually consistent with it).
4. TanStack Query: `QueryClientProvider` wired into the router shell + a small `src/lib/query.ts` infrastructure module. **No real data source** (no API/Supabase this slice); any stub data must be local, clearly marked.
5. `main.tsx` mounts the Router; **do not rewrite `App.tsx`** (parallel session owns it; leave it as the design specimen — note this decision in the PR).
6. **Definition of done:** every route renders with design tokens; navigation works; `pnpm --filter web typecheck` and `pnpm --filter web build` both pass; no backend, no new runtime deps beyond router + query; PR description in Vietnamese with a short checklist; conventional commits; after the PR, update `PROGRESS.md` (slice ① done, PR #2 open, next = slice ② Hono API + `packages/domain`).
7. **Never** commit secrets, `spike/data/`, or the parallel session's files.