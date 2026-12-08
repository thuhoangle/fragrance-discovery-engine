// Shared by playwright.config.ts (webServer env) and the mock (routes, session key).
// `.test` is a reserved TLD, so a missed route can never reach a real Supabase project.
export const FAKE_SUPABASE_URL = 'http://supabase.e2e.test'
export const FAKE_ANON_KEY = 'e2e-anon-key'

export const E2E_PORT = 5183
