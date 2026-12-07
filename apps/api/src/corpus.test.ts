import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { similarity } from '@fde/domain'
import type { FragranceRow } from './corpus'

const pages: { rows: FragranceRow[]; count: number }[] = []

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        range: async (from: number, to: number) => {
          const all = pages[0]
          if (!all) return { data: null, error: { message: 'boom' }, count: null }
          return { data: all.rows.slice(from, to + 1), error: null, count: all.count }
        },
      }
      return query
    },
  }),
}))

const { toCorpus, getCorpus } = await import('./corpus')

function row(over: Partial<FragranceRow> & { slug: string }): FragranceRow {
  return {
    name: over.slug,
    concentration: 'EDP',
    release_year: null,
    brands: { name: 'Creed' },
    families: { name: 'Fruity' },
    fragrance_notes: [],
    fragrance_accords: [],
    ...over,
  }
}

const aventus = row({
  slug: 'aventus-creed',
  name: 'Aventus',
  release_year: 2010,
  fragrance_notes: [
    { position: 'top', notes: { name: 'Pink Pepper' } },
    { position: 'middle', notes: { name: 'Pineapple' } },
    { position: 'base', notes: { name: 'Birch' } },
    { position: 'unspecified', notes: { name: 'Musk' } },
  ],
  fragrance_accords: [
    { strength: 0.4, accords: { name: 'fresh' } },
    { strength: 0.95, accords: { name: 'woody' } },
  ],
})

const sibling = row({
  slug: 'green-irish-tweed-creed',
  name: 'Green Irish Tweed',
  families: { name: 'Fresh & Green' },
  fragrance_notes: [{ position: 'base', notes: { name: 'Birch' } }],
  fragrance_accords: [{ strength: 0.9, accords: { name: 'woody' } }],
})

const stub = row({ slug: 'rls-test-x', brands: null, families: null })

describe('toCorpus — DB rows to domain features', () => {
  const corpus = toCorpus([aventus, sibling, stub])

  it('keys everything by slug and skips rows with no notes and no accords', () => {
    expect([...corpus.vectorBySlug.keys()]).toEqual(['aventus-creed', 'green-irish-tweed-creed'])
    expect(corpus.skipped).toEqual(['rls-test-x'])
  })

  it('loads accords from fragrance_accords so the accord component is live', () => {
    const a = corpus.vectorBySlug.get('aventus-creed')
    const b = corpus.vectorBySlug.get('green-irish-tweed-creed')
    expect(a?.accords).toEqual({ woody: 1, fresh: 1 })
    expect(a?.dims).not.toBeNull()
    if (!a || !b) throw new Error('missing vectors')
    expect(similarity(a, b).components.accords).toBeCloseTo(1 / Math.SQRT2)
  })

  it('sets the family from the DB label, not from the accords', () => {
    expect(corpus.vectorBySlug.get('aventus-creed')?.family).toBe('fruity')
    expect(corpus.vectorBySlug.get('green-irish-tweed-creed')?.family).toBe('fresh')
  })

  it('canonicalises note keys and counts unspecified notes as middle', () => {
    const notes = corpus.vectorBySlug.get('aventus-creed')?.notes ?? {}
    expect(Object.keys(notes).sort()).toEqual(['birch', 'musk', 'pineapple', 'pink pepper'])
    expect(notes['musk']).toBeCloseTo(notes['pineapple'] ?? Number.NaN)
  })

  it('keeps display names and strengths in the detail, strongest accord first', () => {
    expect(corpus.detailBySlug.get('aventus-creed')).toMatchObject({
      name: 'Aventus',
      brand: 'Creed',
      releaseYear: 2010,
      family: 'fruity',
      notes: { top: ['Pink Pepper'], middle: ['Pineapple'], base: ['Birch'], unspecified: ['Musk'] },
      accords: [
        { name: 'woody', strength: 0.95 },
        { name: 'fresh', strength: 0.4 },
      ],
    })
  })

  it('maps an unknown family label to null and scores it as unknown', () => {
    const odd = toCorpus([row({ ...sibling, slug: 'odd', families: { name: 'Nope' } })])
    expect(odd.detailBySlug.get('odd')?.family).toBeNull()
    expect(odd.vectorBySlug.get('odd')?.family).toBeUndefined()
  })
})

describe('getCorpus — paged load with the caller token', () => {
  const env = { ...process.env }
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_ANON_KEY = 'anon'
    pages.length = 0
  })
  afterEach(() => {
    process.env = { ...env }
  })

  it('reads past one page and retries after a failed load', async () => {
    await expect(getCorpus('jwt')).rejects.toThrow('supabase read failed at fragrances page 0')

    const many = Array.from({ length: 501 }, (_, i) => ({ ...sibling, slug: `p-${i}` }))
    pages.push({ rows: many, count: 501 })
    const corpus = await getCorpus('jwt')
    expect(corpus.vectorBySlug.size).toBe(501)
  })

  it('fails loud when the read is short of the table count', async () => {
    vi.resetModules()
    const fresh = await import('./corpus')
    pages.push({ rows: [sibling], count: 600 })
    await expect(fresh.getCorpus('jwt')).rejects.toThrow('read 1 fragrances but the table reports 600')
  })

  it('fails loud when RLS hides every row', async () => {
    vi.resetModules()
    const fresh = await import('./corpus')
    pages.push({ rows: [], count: 0 })
    await expect(fresh.getCorpus('jwt')).rejects.toThrow('read 0 fragrances')
  })

  it('names the missing env vars', async () => {
    vi.resetModules()
    const fresh = await import('./corpus')
    delete process.env.SUPABASE_ANON_KEY
    await expect(fresh.getCorpus('jwt')).rejects.toThrow('SUPABASE_ANON_KEY')
  })
})
