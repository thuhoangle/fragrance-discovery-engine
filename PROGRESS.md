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
| M0 | Foundations | ✅ done | Theme + routing (PR #4) · domain+Hono API (PR #7) · Supabase schema/auth/RLS (PR #8, #9) · real magic-link auth (PR #10) · Vitest+Playwright+CI (PR #11) · Vercel API function (PR #12). **LIVE**: https://fragrance-discovery-engine.vercel.app (`/` 200, `/api/health` 200, `/api/similarity` 401 no-JWT) |
| M1 | Vocabulary + ingestion + seed | 🚧 in progress | M1-a (PR #13): Scento harvest tool + 53-perfume dataset. M1-b (PR #14): 10-pigment vocab + 14-family mapping (`packages/domain/src/vocab.ts`). M1-c (PR này): `dedupeNotes` + ingest pipeline `scripts/ingest-scento.ts` (dry-run verified: 53 perfumes · 29 brands · 128 canonical notes + 1 alias · 376 positioned note links · 0 unmapped families; `--write` upserts to Supabase reference tables). Next: run `--write` against the live project, then engine on real data + validate vs Scento `/neighbours`. |
| M2–M4 | Wardrobe/logs · similarity · scent map | ⛔ not started | |
| M5–M8 | Post-MVP (profile, NL search, layering, timeline) | ⛔ not started | |

## Current thread

- **UI audit (PR open):** https://github.com/thuhoangle/fragrance-discovery-engine/pull/19 — branch `thuhoangle/explore-wheel-audit` — Explore family wheel rebuilt as a fanned paper disc (annular slices + paper gaps + hub, selection = radial slide instead of an ink outline), serif labels at 0.78R, 14px note glosses, and the stray `[role=radio]` focus rectangle removed. Evidence in `docs/evidence/explore-wheel/`. Static deck `docs/ui-screens.html` still shows the old wheel.
- **PR #1 (merged):** `spike/review-fixes` → `master` — review-driven spike fixes (variant filter, scent-line dedupe, note roots, resolver soft tokens). https://github.com/thuhoangle/fragrance-discovery-engine/pull/1
- **PR #4 (open):** M0 slice ① routing + data layer — `thuhoangle/m0-routing` → `master`. https://github.com/thuhoangle/fragrance-discovery-engine/pull/4
- **Next up:** M1-c done in code — run `pnpm ingest:scento --write` against the live Supabase project (reference tables), then run the engine `@fde/domain` on the real 53-perfume data and validate against Scento `/neighbours`.
- **Done this pass (M1-c — notes vocab + ingest pipeline):** `dedupeNotes()` in `normalize.ts` (token-based, encodes the Rosemary≠Rose / Pineapple≠Apple substring traps as tests) + `scripts/ingest-scento.ts` (`pnpm ingest:scento`, dry-run by default, `--write` upserts). Dry-run on real data: 53 perfumes · 29 brands · **128 canonical notes + 1 alias (Turkish Rose→Rose)** · 376 positioned note links (top 88 / middle 77 / base 109 / unspecified 102) · 10 pigments all reached · 0 unmapped families · 0 duplicate slugs. Notes dedupe from 129→128 via real `normalizeNote`; 5 within-perfume dup rows (Oud×2, Musk×3…) removed.
- **Done this pass (M1-b — controlled vocabulary):** `packages/domain/src/vocab.ts` — the canonical **10-pigment** note-family taxonomy (7 from M0 + `fruity`/`leather`/`amber`, added after the Scento mapping review) + `SCENTO_FAMILY_TO_PIGMENT` (Scento's 14 families → pigments, user-reviewed: Orchard Fruit→fruity, Smoke & Leather→leather, Amber & Resin→amber, Powder Veil→whiteflower) + `pigmentFor()` lookup by name or slug. 10 new unit tests (27 domain total). Data-first: no engine/data logic in this PR.
- **Done this pass (M1-a, PR #13 merged):** `scripts/scento-harvest.mjs` (`pnpm harvest:scento`) harvests the free Scento Perfume API (no key) → 53 family-balanced perfumes with pyramid/flat notes + top-10 neighbours; `data/scento/` (JSONL gitignored, README + attribution).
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