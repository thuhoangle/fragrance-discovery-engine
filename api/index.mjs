// Vercel Function at /api — the single catch-all that receives every /api/*
// request (vercel.json rewrites /api/(.*) → /api/index) and forwards it to the
// compiled Hono handler (built by `apps/api` via tsup), which owns routing.
// Keep the method exports in sync with apps/api/src/index.ts.
export {
  GET,
  POST,
  PUT,
  PATCH,
  DELETE,
  OPTIONS,
} from '../apps/api/dist/index.js'
