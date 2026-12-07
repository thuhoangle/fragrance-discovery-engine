// Local dev server (not the Vercel deployment). `pnpm --filter api dev`.

import { serve } from '@hono/node-server'
import { app } from './app'

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port })
console.log(`API running at http://localhost:${port}/api/health`)