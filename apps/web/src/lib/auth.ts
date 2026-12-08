/**
 * Auth session state for the SPA — mirrors Supabase's session over time so
 * every component (and the API bridge in lib/api.ts) can attach the caller's
 * real JWT. The magic-link flow itself lives in components/sign-in-card.tsx.
 */
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export interface AuthState {
  session: Session | null
  loading: boolean
}

export function useSession(): AuthState {
  const [state, setState] = useState<AuthState>({ session: null, loading: true })

  useEffect(() => {
    if (!supabase) {
      setState({ session: null, loading: false })
      return
    }
    void supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false })
    })
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false })
    })
    return () => subscription.subscription.unsubscribe()
  }, [])

  return state
}

/** The current access token for the Hono API, if signed in. */
export async function currentAccessToken(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}
/**
 * The API rejected our token. The first time, try a refresh (the token may have
 * rotated mid-request); if the API rejects us again, drop the local session so
 * the screen can offer a fresh sign-in.
 */
export async function recoverFromUnauthorized(alreadyRefreshed: boolean): Promise<void> {
  if (!supabase) return
  if (!alreadyRefreshed) {
    const { error } = await supabase.auth.refreshSession()
    if (!error) return
  }
  await supabase.auth.signOut({ scope: 'local' })
}
