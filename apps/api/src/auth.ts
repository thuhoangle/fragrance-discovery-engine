// Auth middleware — SLICE ② STUB.
// The real flow (slice ③) verifies a Supabase-issued JWT and resolves
// `auth.uid()` + the invite-allowlist profile. Until Supabase exists, this
// accepts a single fixed bearer token so the client→server auth *path* is
// exercised end-to-end without a real identity provider.
//
//   Authorization: Bearer <FDE_STUB_TOKEN | 'dev-stub-token'>
//
// Expose a mock authenticated user on the context; routes read it via
// `c.get('user')`. The token value is a secret the SPA must send — the API
// deliberately rejects requests without it, so the wiring stays honest.

import { createMiddleware } from 'hono/factory'

export interface StubUser {
  sub: string
  displayName: string
  role: 'authenticated'
}

/** Hono context variables shared by the app (extend as real fields land in ③). */
export type ApiEnv = { Variables: { user?: StubUser } }

export const STUB_TOKEN = process.env.FDE_STUB_TOKEN ?? 'dev-stub-token'

export const authGuard = createMiddleware<ApiEnv>(async (c, next) => {
  const header = c.req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined

  if (!token || token !== STUB_TOKEN) {
    return c.json({ error: 'unauthorized', hint: 'send Authorization: Bearer <token>' }, 401)
  }

  // Mock profile — shape mirrors what Supabase auth.uid() will give in ③.
  c.set('user', { sub: 'stub-user', displayName: 'Stub Person', role: 'authenticated' })
  await next()
})
