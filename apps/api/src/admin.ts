import { createClient } from '@supabase/supabase-js'
import { createMiddleware } from 'hono/factory'
import type { ApiEnv } from './auth'

/** One `fragrances` row as the review reads it: every status, with its note links. */
export interface ReviewSourceRow {
  slug: string
  name: string
  status: 'active' | 'pending' | 'merged'
  concentration: string | null
  extra: Record<string, unknown> | null
  brands: { name: string } | null
  families: { name: string } | null
  fragrance_notes: { position: string }[]
}

export interface ReviewRow {
  slug: string
  name: string
  brand: string
  noteCount: number
}

export interface MergedCopy extends ReviewRow {
  /** the slug `extra.merged_into` points at, or null when it is missing */
  mergedInto: string | null
}

export interface CorpusReview {
  counts: { total: number; active: number; pending: number; merged: number }
  /** fixtures left by RLS test runs (`rls-test-*`), any status */
  testStubs: ReviewRow[]
  merged: {
    total: number
    /** merged copies whose `merged_into` is missing or not an active slug */
    dangling: MergedCopy[]
  }
  /** active perfumes with no notes at all */
  noNotes: ReviewRow[]
  /** active perfumes with 1 to THIN_NOTES - 1 notes */
  thinNotes: ReviewRow[]
  noConcentration: ReviewRow[]
  noFamily: ReviewRow[]
}

export const THIN_NOTES = 5
export const TEST_STUB_PREFIX = 'rls-test-'

function toReviewRow(row: ReviewSourceRow): ReviewRow {
  return {
    slug: row.slug,
    name: row.name,
    brand: row.brands?.name ?? '',
    noteCount: row.fragrance_notes.length,
  }
}

function mergedTarget(row: ReviewSourceRow): string | null {
  const target = row.extra?.['merged_into']
  return typeof target === 'string' && target !== '' ? target : null
}

/**
 * Data-quality report over the whole `fragrances` table. Test stubs are listed
 * once, under `testStubs`, and left out of the other lists. Pure, so it is
 * unit-tested directly.
 */
export function reviewCorpus(rows: ReviewSourceRow[]): CorpusReview {
  const isStub = (row: ReviewSourceRow) => row.slug.startsWith(TEST_STUB_PREFIX)
  const active = rows.filter((row) => row.status === 'active' && !isStub(row))
  const activeSlugs = new Set(active.map((row) => row.slug))
  const merged = rows.filter((row) => row.status === 'merged' && !isStub(row))
  const dangling = merged.flatMap((row) => {
    const target = mergedTarget(row)
    if (target && activeSlugs.has(target)) return []
    return [{ ...toReviewRow(row), mergedInto: target }]
  })

  return {
    counts: {
      total: rows.length,
      active: rows.filter((row) => row.status === 'active').length,
      pending: rows.filter((row) => row.status === 'pending').length,
      merged: rows.filter((row) => row.status === 'merged').length,
    },
    testStubs: rows.filter(isStub).map(toReviewRow),
    merged: { total: merged.length, dangling },
    noNotes: active.filter((row) => row.fragrance_notes.length === 0).map(toReviewRow),
    thinNotes: active
      .filter((row) => row.fragrance_notes.length > 0 && row.fragrance_notes.length < THIN_NOTES)
      .map(toReviewRow),
    noConcentration: active.filter((row) => row.concentration === null).map(toReviewRow),
    noFamily: active.filter((row) => row.families === null).map(toReviewRow),
  }
}

/**
 * 403 unless the verified token's `app_metadata.role` is admin. Runs after
 * `authGuard`, which reads the role from Supabase, not from the request.
 */
export const adminOnly = createMiddleware<ApiEnv>(async (c, next) => {
  const user = c.get('user')
  if (!user) return c.json({ error: 'unauthorized' }, 401)
  if (user.role !== 'admin') return c.json({ error: 'forbidden', hint: 'admin only' }, 403)
  await next()
})

const REVIEW_SELECT =
  'slug,name,status,concentration,extra,brands(name),families(name),fragrance_notes(position)'
const PAGE_SIZE = 500

/**
 * Every fragrance row, any status, read fresh as the caller. Not the cached
 * corpus: that one holds active rows with data only.
 */
export async function fetchReviewRows(accessToken: string): Promise<ReviewSourceRow[]> {
  const url = process.env.SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY
  if (!url || !anonKey) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are not set')
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const rows: ReviewSourceRow[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from('fragrances')
      .select(REVIEW_SELECT)
      .order('slug')
      .range(from, from + PAGE_SIZE - 1)
    if (error) {
      // Raw PostgREST text can describe the schema: log it here, keep it out of the response.
      console.error(`review page at ${from}: ${error.message}`)
      throw new Error(`supabase read failed at fragrances page ${from}`)
    }
    const page = (data ?? []) as unknown as ReviewSourceRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }
  return rows
}
