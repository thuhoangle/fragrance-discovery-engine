// Local dev server (not the Vercel deployment). `pnpm --filter api dev`.
// Loads the repo-root .env (SUPABASE_URL/SUPABASE_ANON_KEY) BEFORE importing
// app.ts, whose authGuard reads those vars at module init. On Vercel the env
// comes from the platform instead, so dev.ts is dev-only.

import { serve } from '@hono/node-server'

try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(new URL('../../../.env', import.meta.url))
  }
} catch {
  // no root .env — rely on existing process environment
}

const { app } = await import('./app')

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port })
console.log(`API running at http://localhost:${port}/api/health`)