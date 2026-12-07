/**
 * Mark portrait copies already in Supabase as `merged`, from the DB rows
 * themselves (the ingest does the same from seed.jsonl on its next --write).
 *
 *   pnpm corpus:merge-copies           # dry run: prints the merge list
 *   pnpm corpus:merge-copies --write   # sets status=merged, extra.merged_into
 *
 * Needs SUPABASE_URL + SUPABASE_SERVICE_KEY (repo-root .env or the shell).
 * Undo: set status back to 'active' for the slugs in the printed list.
 */
import process from 'node:process'
import { findCopies } from '../packages/domain/src/copies.ts'

interface Row {
  id: string
  slug: string
  name: string
  status: string
  extra: Record<string, unknown>
  brands: { name: string } | null
  fragrance_notes: { position: string; notes: { name: string } | null }[]
}

try {
  process.loadEnvFile(new URL('../.env', import.meta.url))
} catch {
  // no repo-root .env: rely on the shell environment
}

const WRITE = process.argv.includes('--write')
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_KEY
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set')
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } })
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${await res.text()}`)
  return (res.status === 204 ? null : await res.json()) as T
}

const rows: Row[] = []
for (let from = 0; ; from += 500) {
  const page = await rest<Row[]>(
    'fragrances?select=id,slug,name,status,extra,brands(name),fragrance_notes(position,notes(name))' +
      `&status=in.(active,merged)&order=slug&offset=${from}&limit=500`,
  )
  rows.push(...page)
  if (page.length < 500) break
}

const mergedInto = findCopies(
  rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    house: r.brands?.name ?? null,
    notes: r.fragrance_notes.flatMap((n) => (n.notes ? [{ name: n.notes.name, position: n.position }] : [])),
  })),
)
const toMerge = rows.filter((r) => mergedInto.has(r.slug) && r.status !== 'merged')

const ids = toMerge.map((r) => r.id).join(',')
for (const table of ['wardrobe_items', 'wear_logs', 'ratings']) {
  if (!ids) break
  const refs = await rest<unknown[]>(`${table}?select=fragrance_id&fragrance_id=in.(${ids})`)
  if (refs.length > 0) {
    throw new Error(`${refs.length} ${table} rows point at copies: move them before merging`)
  }
}

for (const r of toMerge) console.log(`${r.slug} -> ${mergedInto.get(r.slug)}`)
const active = rows.filter((r) => r.status === 'active').length - toMerge.length
console.log(`\n${toMerge.length} to merge; ${active} active after`)

if (!WRITE) {
  console.log('dry run: re-run with --write to apply')
  process.exit(0)
}
for (const r of toMerge) {
  await rest(`fragrances?id=eq.${r.id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'merged', extra: { ...r.extra, merged_into: mergedInto.get(r.slug) } }),
  })
}
console.log('merged.')
