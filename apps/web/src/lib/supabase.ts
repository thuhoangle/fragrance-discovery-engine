/**
 * Browser-side Supabase client (anon key only — RLS gates every read/write).
 * Env vars: VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (root .env, loaded in
 * dev via vite `envDir: '..'`; on Vercel set in project settings).
 * When unset the app stays fully functional with the honest "not configured"
 * state — auth UI renders that instead of crashing.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@db/database'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(url as string, anonKey as string)
  : null
/** The configured client, or a clear error for callers that need one. */
export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error('Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')
  }
  return supabase
}

/** Slug is the public id; user tables reference `fragrances.id`. */
export async function fragranceIdForSlug(slug: string): Promise<string> {
  const { data, error } = await requireSupabase()
    .from('fragrances')
    .select('id')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(`finding ${slug} failed: ${error.message}`)
  if (!data) throw new Error(`no perfume with slug ${slug}`)
  return data.id
}
