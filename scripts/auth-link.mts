/**
 * Local dev sign-in without an inbox: asks Supabase Auth's admin API for a
 * one-time magic link and prints it, so you can open it in a browser that
 * cannot reach your mail.
 *
 *   pnpm auth:link you@example.com [redirect-url]
 *
 * Needs SUPABASE_URL + SUPABASE_SERVICE_KEY (repo-root .env or the shell).
 * The link signs that account in: open it yourself, never paste it anywhere.
 */
import process from 'node:process'

try {
  process.loadEnvFile(new URL('../.env', import.meta.url))
} catch {
  // no repo-root .env: rely on the shell environment
}

const [email, redirectTo = 'http://localhost:5173'] = process.argv.slice(2)
const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_KEY

if (!email) {
  console.error('usage: pnpm auth:link <email> [redirect-url]')
  process.exit(1)
}
if (!url || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set (repo-root .env or the shell)')
  process.exit(1)
}

const res = await fetch(`${url}/auth/v1/admin/generate_link`, {
  method: 'POST',
  headers: {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ type: 'magiclink', email, redirect_to: redirectTo }),
}).catch((err: unknown) => {
  const cause = err instanceof Error && err.cause instanceof Error ? err.cause.message : String(err)
  console.error(`could not reach ${url}: ${cause}`)
  process.exit(1)
})
const body = (await res.json().catch(() => ({}))) as {
  action_link?: string
  properties?: { action_link?: string }
  msg?: string
  error_description?: string
}
const link = body.action_link ?? body.properties?.action_link
if (!res.ok || !link) {
  const reason = body.msg ?? body.error_description ?? `HTTP ${res.status}`
  console.error(`could not generate a link for ${email}: ${reason}`)
  process.exit(1)
}

console.log(`one-time sign-in link for ${email} (expires in about an hour, works once):`)
console.log(link)
