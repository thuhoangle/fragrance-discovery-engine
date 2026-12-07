# Deploying to Vercel

Two-part deploy because this is a monorepo: the static SPA (`apps/web`) and the
Hono API (`apps/api`) are separate surfaces. The SPA config is ready here; the
API function hookup needs your Vercel account (below).

## 1. Static SPA (ready — `vercel.json`)

`vercel.json` points Vercel at the Vite build (`apps/web/dist`) with SPA
rewrites. To deploy:

```bash
npx vercel link --yes               # connects the repo to a Vercel project
npx vercel env add VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_ANON_KEY production
npx vercel --prod
```

Only `VITE_*` vars reach the browser — complete the `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` pair from the dashboard (Authentication → URL
Configuration / API keys) or the root `.env`.

## 2. Hono API (needs your account + the Vercel adapter)

The API currently bundles to a bare ESM/Node target via `tsup`; Vercel runs
serverless functions, so Serverless functions need the Hono → Vercel adapter.
This is the part that must be validated with a real Vercel account:

1. Add `@hono/vercel` and export the `handle(app)` function from a Vercel
   Function path (e.g. `apps/api/src/handler.ts` consumed by `api/index.ts`)
   as the adapter's entrypoint.
2. Set server env on the project: `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
3. The SPA proxies `/api` to same-origin in production (no Vite proxy on
   Vercel), so the rewrite in `vercel.json` explicitly excludes `/api/*`.

Done as a follow-up PR after slice-④ PR B merges; the CI `build` job uploads
`apps/api/dist` so this is the only remaining deploy gap.
