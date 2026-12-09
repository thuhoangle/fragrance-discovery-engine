import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReviewSourceRow } from './admin'

const reviewPages: { rows: ReviewSourceRow[] | null; error?: string }[] = []
const ROLES: Record<string, string | undefined> = { 'admin-jwt': 'admin', 'member-jwt': 'member' }

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getUser: async (token: string) =>
        token in ROLES
          ? { data: { user: { id: token, app_metadata: { role: ROLES[token] } } }, error: null }
          : { data: { user: null }, error: new Error('bad jwt') },
    },
    from: () => ({
      select: () => ({
        order: () => ({
          range: async () => {
            const page = reviewPages.shift()
            if (!page) return { data: [], error: null }
            return page.error
              ? { data: null, error: { message: page.error } }
              : { data: page.rows, error: null }
          },
        }),
      }),
    }),
  }),
}))

function row(slug: string, over: Partial<ReviewSourceRow> = {}): ReviewSourceRow {
  return {
    slug,
    name: `${slug} name`,
    status: 'active',
    concentration: 'EDP',
    extra: {},
    brands: { name: 'House' },
    families: { name: 'Woods' },
    fragrance_notes: Array.from({ length: 6 }, () => ({ position: 'top' })),
    ...over,
  }
}

const notes = (n: number) => Array.from({ length: n }, () => ({ position: 'base' }))

describe('reviewCorpus', async () => {
  const { reviewCorpus } = await import('./admin')

  it('counts every status and lists each kind of gap among active perfumes', () => {
    const review = reviewCorpus([
      row('full'),
      row('bare', { fragrance_notes: [] }),
      row('thin', { fragrance_notes: notes(4) }),
      row('no-conc', { concentration: null }),
      row('no-family', { families: null }),
      row('waiting', { status: 'pending', fragrance_notes: [] }),
    ])
    expect(review.counts).toEqual({ total: 6, active: 5, pending: 1, merged: 0 })
    expect(review.noNotes.map((r) => r.slug)).toEqual(['bare'])
    expect(review.thinNotes).toEqual([{ slug: 'thin', name: 'thin name', brand: 'House', noteCount: 4 }])
    expect(review.noConcentration.map((r) => r.slug)).toEqual(['no-conc'])
    expect(review.noFamily.map((r) => r.slug)).toEqual(['no-family'])
  })

  it('flags merged copies whose target is missing, merged itself or unknown', () => {
    const review = reviewCorpus([
      row('kept'),
      row('copy-ok', { status: 'merged', extra: { merged_into: 'kept' } }),
      row('copy-chain', { status: 'merged', extra: { merged_into: 'copy-ok' } }),
      row('copy-lost', { status: 'merged', extra: { merged_into: 'gone' } }),
      row('copy-blank', { status: 'merged', extra: null }),
    ])
    expect(review.merged.total).toBe(4)
    expect(review.merged.dangling.map((r) => [r.slug, r.mergedInto])).toEqual([
      ['copy-chain', 'copy-ok'],
      ['copy-lost', 'gone'],
      ['copy-blank', null],
    ])
  })

  it('lists test stubs once and keeps them out of the gap lists', () => {
    const review = reviewCorpus([
      row('rls-test-abc', { fragrance_notes: [], concentration: null, families: null, brands: null }),
      row('rls-test-old', { status: 'merged', extra: null, brands: null, fragrance_notes: [] }),
      row('real'),
    ])
    expect(review.testStubs.map((r) => r.slug)).toEqual(['rls-test-abc', 'rls-test-old'])
    expect(review.counts).toEqual({ total: 3, active: 2, pending: 0, merged: 1 })
    expect(review.merged).toEqual({ total: 0, dangling: [] })
    expect(review.noNotes).toEqual([])
    expect(review.noConcentration).toEqual([])
    expect(review.noFamily).toEqual([])
  })

  it('reports an empty table as all zeros', () => {
    const review = reviewCorpus([])
    expect(review.counts).toEqual({ total: 0, active: 0, pending: 0, merged: 0 })
    expect(review.merged.dangling).toEqual([])
  })
})

describe('GET /api/admin/review', () => {
  const env = { ...process.env }
  const get = async (token?: string) => {
    vi.resetModules()
    const { app } = await import('./app')
    return app.request('/api/admin/review', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  }

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_ANON_KEY = 'anon'
    reviewPages.length = 0
  })
  afterEach(() => {
    process.env = { ...env }
  })

  it('answers 401 without a token or with an invalid one', async () => {
    expect((await get()).status).toBe(401)
    expect((await get('forged')).status).toBe(401)
  })

  it('answers 403 to a member and never reads the table', async () => {
    reviewPages.push({ rows: [row('should-not-be-read')] })
    const res = await get('member-jwt')
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'forbidden', hint: 'admin only' })
    expect(reviewPages).toHaveLength(1)
  })

  it('returns the report to an admin, paging past 500 rows', async () => {
    const many = Array.from({ length: 500 }, (_, i) => row(`p-${String(i).padStart(3, '0')}`))
    reviewPages.push({ rows: many }, { rows: [row('rls-test-x')] })
    const res = await get('admin-jwt')
    expect(res.status).toBe(200)
    const body = (await res.json()) as { counts: { total: number }; testStubs: { slug: string }[] }
    expect(body.counts.total).toBe(501)
    expect(body.testStubs.map((r) => r.slug)).toEqual(['rls-test-x'])
  })

  it('answers 503 without the raw database error when the read fails', async () => {
    reviewPages.push({ rows: null, error: 'relation "secret_table" does not exist' })
    const res = await get('admin-jwt')
    expect(res.status).toBe(503)
    expect(JSON.stringify(await res.json())).not.toContain('secret_table')
  })
})
