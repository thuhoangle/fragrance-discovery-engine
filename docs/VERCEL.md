# Deploying to Vercel

One Vercel project serves both the static SPA (`apps/web`) and the Hono API
(`apps/api`) from the same origin, so the browser's same-origin `/api` calls
need no CORS.

## How it's wired

- `vercel.json` builds the API then the SPA, serves `apps/web/dist` as the
  static site, and rewrites every `/api/*` request to the `/api/index` Vercel
  Function (rule order matters — the API rule comes before the SPA fallback).
- `api/index.mjs` is the single catch-all Function: it re-exports the handler
  compiled by `apps/api` (tsup → `dist/index.js`), which owns routing by full
  path. Every HTTP verb is exported so Vercel forwards all methods to Hono,
  and Hono answers 404/405 itself.

## Deploy (first time — needs your Vercel account)

```bash
npx vercel link --yes
npx vercel env add VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_ANON_KEY production
npx vercel env add SUPABASE_URL production
npx vercel env add SUPABASE_ANON_KEY production
npx vercel --prod
```

`VITE_*` vars reach the browser (SPA); `SUPABASE_URL`/`SUPABASE_ANON_KEY`
(without the `VITE_` prefix) stay server-side for the API's JWT verification.
Only the anon key ever goes to the client; the service role is not used here.

## Validate after deploy

```bash
curl -s https://<project>.vercel.app/api/health        # {"ok":true,...}
curl -s -o /dev/null -w '%{http_code}\n' https://<project>.vercel.app/api/similarity?base=sycomore  # 401 (no JWT)
```

Prod URL for the SPA is your Vercel domain; add it to Supabase's
`additional_redirect_urls` (Dashboard → Authentication → URL Configuration) so
the magic-link redirect returns to the deployed app, and set the matching
`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` in the project env.
