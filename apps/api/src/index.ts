// Vercel serverless entry. Deployed route paths mount at /api — see app.ts for
// the route table and the plan for how a single handler covers GET+POST.

import { handle } from 'hono/vercel'
import { app } from './app'

export const GET = handle(app)
export const POST = handle(app)