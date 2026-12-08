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