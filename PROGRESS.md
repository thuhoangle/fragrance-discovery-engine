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
| M0 | Foundations | 🚧 in progress | Theme + routing/data (PR #4) + slice ② (PR #7) done. **Slice ③ done (`thuhoangle/m0-supabase`)**: schema v1 (3 zones, `supabase/migrations/`), invite allowlist + magic-link gate (`before_user_created` hook), RLS (reference read-only cho authenticated, user zone owner-only), RLS two-user test script (`scripts/rls-two-user-test.mts`) — verified trên Postgres 15 thật (3 bug SQL bắt & sửa). Remaining: ④ Vitest/Playwright + CI + Vercel deploy |
| M1 | Vocabulary + ingestion + seed | ⛔ not started | Blocked on: Scento terms confirmation (email), curated vocab build |
| M2–M4 | Wardrobe/logs · similarity · scent map | ⛔ not started | |
| M5–M8 | Post-MVP (profile, NL search, layering, timeline) | ⛔ not started | |

## Current thread

- **PR #1 (merged):** `spike/review-fixes` → `master` — review-driven spike fixes (variant filter, scent-line dedupe, note roots, resolver soft tokens). https://github.com/thuhoangle/fragrance-discovery-engine/pull/1
- **PR #4 (open):** M0 slice ① routing + data layer — `thuhoangle/m0-routing` → `master`. https://github.com/thuhoangle/fragrance-discovery-engine/pull/4
- **Next up:** M0 slice ④ finished code-wise — còn lại bước deploy thật trên account Vercel của bạn (link + env + `vercel --prod`), recipe ở `docs/VERCEL.md`.
- **Done this pass (slice ④ PR C — Vercel API function):** hookup Hono API function. `apps/api/src/index.ts` export đủ 6 HTTP method qua `handle(app)` (`hono/vercel` — không cần dep mới); root `api/index.mjs` = Vercel Function catch-all re-export handler built; `vercel.json` build cả api+web + rewrite `/api/(.*)` → `/api/index` (đặt trước SPA fallback). **Verify runtime**: root function `api/index.mjs` serve `/api/health` → 200 (adapter `hono/vercel` hoạt động với dist). Gates xanh. Live deploy cần account Vercel (không validate headless được).
- **Done this pass (slice ④ PR B — test infra + CI + deploy config):** Vitest web (8 unit tests trên mapper `webFamily`/`toSimilarRows`/`whyForTopMatch`, node env) + Playwright smoke (`e2e/smoke.spec.ts`, 4 tests: boot+brand, mọi route ra level-1 heading, nav click, onboarding tracker + sign-in card — xanh không cần Supabase env) + CI GitHub Actions (`.github/workflows/ci.yml`: job `test` typecheck+test+build, job `e2e` Playwright chromium) + `vercel.json` (SPA rewrite, root `apps/web/dist`) + `docs/VERCEL.md`. Verify local: typecheck 3/3 · test 17+8 · build · e2e 4/4.
- **Done this pass (slice ④ PR A — real auth):** wire magic-link vào SPA onboarding (`components/sign-in-card.tsx`, `lib/supabase.ts`, `lib/auth.ts`, vite `envDir:'../..'`), thay JWT stub ở `apps/api` bằng `supabase.auth.getUser(token)` thật (401/503 nếu thiếu/không cấu hình). **Bắt 2 bug thật trên live Supabase** → thêm migration 0004 + 0005 + 0006: (a) `before_user_created` payload contract giờ là `{metadata, user}` (email ở `user.email`) chứ không flat — kỹ thuật cũ đọc `->>'email'` rỗng → **mọi signup fail**; (b) Auth bỏ qua return của hook (`BeforeUserCreatedOutput struct{}`) → không stamp role qua return; (c) `auth.users.app_metadata` là GENERATED column (derive từ `raw_app_meta_data`) → update thẳng app_metadata lỗi 500. Fix: hook reflux thành gate thuần + **`handle_new_user` trigger stamp role vào `raw_app_meta_data`**. Verify live: RLS test **12/12**, role `admin` vào `app_metadata` + **JWT thật mang role** + profile seeded, gate chặn stranger + không sign-in được.
- **Done this pass:** M0 slice ③ Supabase schema v1 + magic-link auth + invite allowlist + RLS — `supabase/config.jsonc` (site_url 5173, hook `before_user_created` bật) + 3 migrations: `0001_schema_v1.sql` (19 tables: reference/derived/user, enum, chỉ mục, `user_id default auth.uid()`), `0002_auth_invite_allowlist.sql` (allowlist + hook gate + auto-profile trigger), `0003_rls.sql` (29 policies, vô hiệu hoá mọi direct touch lên `invite_allowlist`). `scripts/rls-two-user-test.mts` (dep-free, chạy khi có project: gate + isolation + stamping + anon lock; `pnpm db:rls-test`). **Verify thật trên Postgres 15 throwaway**: 3 migration apply 0 lỗi, gate reject email lạ + stamp `app_metadata.role`, auto-profile, A thấy row của A, B 0 row, B update 0 row, anon bị chặn. Bắt & sửa 3 bug SQL thật: param `user` (reserved), biến `email` ambiguous với cột, `jsonb_set` không tạo intermediate key → merge `||`.
- **Done this pass:** M0 slice ② Hono API skeleton + `packages/domain` — `apps/api`: `GET /api/health` + `GET /api/similarity?base=` (guard bởi JWT stub, 401 nếu thiếu token), xếp hạng seed qua `@fde/domain`; trả `family` + `why` chips từ `sharedGround` (helper domain mới, có test). Seed corpus mở rộng 10 → ~39 perfumes. SPA: `lib/api.ts` (fetch `/api/similarity` + React Query hook + mapper) và Detail screen's Similar panel giờ chạy qua API call (Vite proxy `/api` → 8787), error state nếu API không lên. Stub token `dev-stub-token` (sẽ thay bằng JWT verification thật ở slice ③). typecheck + build + 17 Vitest pass.
- **Done this pass:** slice ① routing + data layer — file-based TanStack Router (Vite plugin `@tanstack/router-vite-plugin`, pinned từ `pnpm view`), React Query wired vào router shell (`src/lib/query.ts` + QueryClientProvider trong `__root.tsx`), routes `/` `/wardrobe` `/perfume/<id>` `/map` `/onboarding`; stub data local `src/lib/stub-data.ts` đánh dấu rõ phải xoá; `App.tsx` GIỮ NGUYÊN (specimen — session song song sở hữu, `main.tsx` mount RouterProvider); typecheck + build pass; PR description tiếng Việt kèm checklist.

## Open items (owner decisions)

1. **Golden labels**: `spike/golden.json` #5 (DHI↔Valentino Uomo Intense) and #6 (Acqua di Giò↔Bvlgari Aqva) are guesses; the data suggests "somewhat", not "very_similar". Relabel → `pnpm eval` in `spike/`.
2. **Scento terms email** (~10 min; unblocks M1 seeding). Check Fragella pricing alongside.
3. **Supabase project LIVE (2026-12-07, prereq slice ④ cleared)**: `fragrance-discovery-engine` ref `xpeaptkpwntgrpwlusgd` (ap-southeast-1, free tier). Migrations 0001–0006 đã push lên production; auth `before_user_created` hook enabled qua `supabase config push`; **RLS two-user test PASSED live 12/12** (gate + stranger-no-signin + isolation + stamping + anon lock). Keys trong `.env` (root, gitignored) + template `.env.example`. Đã gen `supabase/types/database.ts`. Owner email `thisishoangf@gmail.com` đã trong `invite_allowlist` (role_=admin) — sign up qua magic link sẽ nhận role admin.
4. **Parallel session's uncommitted work**: `AGENTS.md`, `apps/web/src/components/{bloom,family-wheel,note-pyramid,quiet-link,rating,similar-panel,still}.tsx`, `apps/web/src/data.ts`, `apps/web/src/screens/` exist untracked on disk. Commit or prune when stable.
5. **PR-per-step workflow** — ✅ confirmed 2026-12-07: branch per milestone slice → PR → merge to `master`. PR #1 (spike review fixes) is open as the first example.

## Branch / commit policy (confirmed)

- **Default branch: `master`** (renamed from `main` 2026-12-07 — GitHub default updated, remote `main` deleted). The parallel session still has local `main`: it must pull/merge `master` and stop pushing `main`, or a stray `main` reappears.
- **`master` is protected (2026-12-07):** PR-only merges — direct pushes blocked for everyone (admins included), force-push/delete blocked; auto-delete head branches on.
- **All branches except `master` SHOULD be prefixed `thuhoangle/`** (e.g. `thuhoangle/<slice>`) — recommended, **not** enforced (no CI check). `.githooks/pre-push` (install once: `git config core.hooksPath .githooks`) warns on misnamed branches but does not block; only `master` push is a hard block.
- One PR per slice, merge to `master` after review. Suggested split: PR ① routing + data layer, PR ② Hono API + `packages/domain`, PR ③ Supabase schema + auth + RLS, PR ④ CI + deploy.
- Never commit `spike/data/` (gitignored) or credentials.
- Two sessions can work the same branch concurrently: `git pull --rebase` before pushing; claim the active chunk in "Current thread".

## Key documents

- `docs/plan.md` — approved plan of record (source of truth)
- `docs/design-direction.md` + `docs/ui-moodboard.html` — design v0.1 (AA-audited)
- `docs/families-and-pigments.md` — families ↔ 7 pigments data-bridge decision
- `spike/README.md` — spike verdict, per-pair results, weight sweep, M1 implications