// Vercel serverless entry. Mounted as a single Vercel Function at `/api` via
// the root `api/index.mjs` + the `/api/(.*)` rewrite in vercel.json, so every
// /api/* request lands here and Hono keeps routing by the full path.
//
// Each HTTP verb is exported so Vercel knows the function accepts it; the app
// returns its own 404/405 for anything unregistered rather than letting a
// missing-export 405 answer first. Keep the root api/index.mjs re-export in
// sync with these names.

import { handle } from 'hono/vercel'
import { app } from './app'

export const GET = handle(app)
export const POST = handle(app)
export const PUT = handle(app)
export const PATCH = handle(app)
export const DELETE = handle(app)
export const OPTIONS = handle(app)
