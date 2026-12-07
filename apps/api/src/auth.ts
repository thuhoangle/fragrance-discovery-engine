// Auth middleware — verifies a real Supabase-issued JWT server-side.
//
//   Authorization: Bearer <access token from the supabase-js session>
//
// `supabase.auth.getUser(token)` resolves the token against the live auth
// service and returns the user, whose id is `auth.uid()`'s subject. The role
// comes from app_metadata.role — stamped by the invite-allowlist
// before_user_created hook in slice ③ — so the API can branch on it without a
// separate lookup. The slice ② stub token is gone; every protected route now
// requires a genuine session JWT.

import { createMiddleware } from 'hono/factory'
import { createClient } from '@supabase/supabase-js'

export interface AuthUser {
  sub: string
  email: string | null
  displayName: string | null
  role: string
}

/** Hono context variables shared by the app. */
export type ApiEnv = { Variables: { user?: AuthUser; accessToken?: string } }

const url = process.env.SUPABASE_URL
const anonKey = process.env.SUPABASE_ANON_KEY

// Created once at boot. Missing env → every protected route reports 503
// "auth not configured" rather than silently falling back to a stub.
const supabase = url && anonKey ? createClient(url, anonKey) : null

export const authGuard = createMiddleware<ApiEnv>(async (c, next) => {
  if (!supabase) {
    return c.json(
      { error: 'auth not configured', hint: 'set SUPABASE_URL and SUPABASE_ANON_KEY on the server' },
      503,
    )
  }

  const header = c.req.header('authorization')
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined
  if (!token) {
    return c.json({ error: 'unauthorized', hint: 'send Authorization: Bearer <supabase jwt>' }, 401)
  }

  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) {
    return c.json({ error: 'unauthorized', hint: 'token invalid or expired' }, 401)
  }

  const meta = data.user.app_metadata as { role?: string } | undefined
  c.set('user', {
    sub: data.user.id,
    email: data.user.email ?? null,
    displayName: (data.user.user_metadata?.display_name as string | undefined) ?? null,
    role: meta?.role ?? 'member',
  })
  c.set('accessToken', token)
  await next()
})
