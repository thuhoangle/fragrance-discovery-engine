import { describe, expect, it } from 'vitest'
import { adjustWeight, runQuery, type ParsedQuery, type QueryCorpus } from '../src/query'
import { buildNameIndex } from '../src/search'
import type { FeatureVector } from '../src/types'

function vec(
  id: string,
  name: string,
  accords: string[],
  notes: string[],
  dims: [number, number] | null = null,
  family = 'woods',
): FeatureVector {
  return {
    perfume: { id, brand: 'B', name, notes: { top: [], middle: [], base: [] }, accords },
    accords: Object.fromEntries(accords.map((a) => [a, 1])),
    notes: Object.fromEntries(notes.map((n) => [n, 1])),
    family,
    dims,
    completeness: 1,
  }
}

const VECTORS = [
  vec('eau-duelle', 'Eau Duelle', ['vanilla', 'spicy', 'woody'], ['vanilla', 'cardamom', 'cedar']),
  vec('v-spicy', 'Vanilla Spice', ['vanilla', 'spicy'], ['vanilla', 'pepper']),
  vec('v-woody', 'Vanilla Wood', ['vanilla', 'woody'], ['vanilla', 'cedar']),
  vec('s-woody', 'Spiced Cedar', ['spicy', 'woody'], ['cardamom', 'cedar']),
  vec('w-only', 'Plain Cedar', ['woody'], ['cedar', 'vetiver']),
  vec('c-fresh', 'Lemon Splash', ['citrus', 'fresh'], ['lemon'], [-0.8, -0.5], 'citrus'),
  vec('c-warm', 'Lemon Ember', ['citrus', 'spicy'], ['lemon', 'cardamom'], [0.5, 0], 'citrus'),
  vec('colonia-a', 'Colonia', ['citrus'], ['bergamot'], null, 'citrus'),
  vec('colonia-b', 'Colonia', ['citrus', 'woody'], ['bergamot', 'cedar'], null, 'citrus'),
]

const CORPUS: QueryCorpus = {
  vectors: VECTORS,
  vectorBySlug: new Map(VECTORS.map((v) => [v.perfume.id, v])),
  nameIndex: buildNameIndex(
    VECTORS.map((v) => ({
      slug: v.perfume.id,
      name: v.perfume.name,
      brand: v.perfume.id === 'colonia-b' ? 'Other House' : 'Acqua di Parma',
      family: v.family ?? null,
    })),
  ),
}

const query = (parts: Partial<ParsedQuery>): ParsedQuery => ({
  adjust: [],
  filters: {},
  vibes: [],
  ...parts,
})

function ok(q: ParsedQuery) {
  const result = runQuery(q, CORPUS)
  if (result.status !== 'ok') throw new Error(`expected ok, got ${result.status}`)
  return result
}

const carrying = (slugs: string[], accord: string) =>
  slugs.filter((slug) => Object.hasOwn(CORPUS.vectorBySlug.get(slug)!.accords, accord)).length

describe('adjustWeight', () => {
  it('raises a present or missing accord and sends "less" negative', () => {
    expect(adjustWeight(1, 'more')).toBe(2)
    expect(adjustWeight(undefined, 'more')).toBe(1)
    expect(adjustWeight(-1, 'more')).toBe(1)
    expect(adjustWeight(1, 'less')).toBe(-1)
    expect(adjustWeight(undefined, 'less')).toBe(-1)
  })
})

describe('runQuery', () => {
  it('lowering an accord lowers it in the top results', () => {
    const top = (q: ParsedQuery) => ok(q).rows.slice(0, 3).map((r) => r.slug)
    const plain = top(query({ anchor: 'eau-duelle' }))
    const less = top(query({ anchor: 'eau-duelle', adjust: [{ accord: 'vanilla', dir: 'less' }] }))
    expect(carrying(less, 'vanilla')).toBeLessThan(carrying(plain, 'vanilla'))
  })

  it('lowering an accord the anchor lacks still pushes perfumes that carry it down', () => {
    const top = (q: ParsedQuery) => ok(q).rows.slice(0, 3).map((r) => r.slug)
    const plain = top(query({ anchor: 's-woody' }))
    const less = top(query({ anchor: 's-woody', adjust: [{ accord: 'vanilla', dir: 'less' }] }))
    expect(carrying(less, 'vanilla')).toBeLessThan(carrying(plain, 'vanilla'))
  })

  it('raising an accord brings perfumes that carry it up', () => {
    const rows = ok(query({ anchor: 'w-only', adjust: [{ accord: 'citrus', dir: 'more' }] })).rows
    expect(rows[0]!.slug).toBe('colonia-b')
  })

  it('reports each adjustment per row against the anchor', () => {
    const [row] = ok(
      query({ anchor: 'Eau Duelle', adjust: [{ accord: 'vanilla', dir: 'less' }] }),
    ).rows
    expect(row!.explanation?.shares.accords.length).toBeGreaterThan(0)
    expect(row!.adjusted).toEqual([{ accord: 'vanilla', dir: 'less', met: true }])
  })

  it('leaves the anchor out and counts what passed the filters', () => {
    const result = ok(query({ anchor: 'eau-duelle', filters: { family: 'citrus' } }))
    expect(result.anchor).toBe('eau-duelle')
    expect(result.candidates).toBe(4)
    expect(result.rows.every((r) => r.slug !== 'eau-duelle')).toBe(true)
  })

  it('ranks the whole corpus when the filters are empty', () => {
    expect(ok(query({ anchor: 'eau-duelle' })).candidates).toBe(VECTORS.length - 1)
  })

  it('asks the user to pick between close names, never guessing', () => {
    const result = runQuery(query({ anchor: 'colonia' }), CORPUS)
    expect(result.status).toBe('pick-anchor')
    if (result.status === 'pick-anchor') {
      expect(result.choices.map((c) => c.slug).sort()).toEqual(['colonia-a', 'colonia-b'])
    }
  })

  it('resolves a picked slug without asking again', () => {
    expect(ok(query({ anchor: 'colonia-a' })).anchor).toBe('colonia-a')
  })

  it('says when the anchor matches nothing', () => {
    expect(runQuery(query({ anchor: 'xqzvw' }), CORPUS)).toEqual({
      status: 'anchor-not-found',
      anchor: 'xqzvw',
    })
  })

  it('returns unknown accords and vibes as unsupported and searches with the rest', () => {
    const result = ok(
      query({
        anchor: 'eau-duelle',
        adjust: [
          { accord: 'longevity', dir: 'more' },
          { accord: 'vanilla', dir: 'less' },
        ],
        vibes: ['mysterious'],
      }),
    )
    expect(result.unsupported).toEqual(['longevity', 'mysterious'])
    expect(result.rows[0]!.adjusted).toEqual([{ accord: 'vanilla', dir: 'less', met: true }])
  })

  it('keeps an adjustment whose accord is also listed as a vibe', () => {
    const result = ok(
      query({ anchor: 'w-only', adjust: [{ accord: 'citrus', dir: 'more' }], vibes: ['citrus'] }),
    )
    expect(result.unsupported).toEqual(['citrus'])
    expect(result.rows[0]!.adjusted).toEqual([{ accord: 'citrus', dir: 'more', met: true }])
  })

  it('has nothing to search for without an anchor, a "more" or a context', () => {
    expect(runQuery(query({ adjust: [{ accord: 'vanilla', dir: 'less' }] }), CORPUS)).toEqual({
      status: 'empty',
    })
    expect(runQuery(query({ vibes: ['mysterious'] }), CORPUS).status).toBe('empty')
  })

  it('turns a vibe into "more" for the accords this corpus has', () => {
    const result = ok(query({ vibes: ['clean'] }))
    expect(result.vibes).toEqual([{ vibe: 'clean', accords: ['fresh', 'citrus'] }])
    expect(result.unsupported).toEqual([])
    expect(result.rows[0]?.slug).toBe('c-fresh')
  })

  it('lets a hand-made adjustment win over a vibe on the same accord', () => {
    const result = ok(query({ vibes: ['clean'], adjust: [{ accord: 'citrus', dir: 'less' }] }))
    expect(result.vibes).toEqual([{ vibe: 'clean', accords: ['fresh', 'citrus'] }])
    expect(result.rows.find((r) => r.slug === 'c-fresh')?.adjusted).toEqual([
      { accord: 'citrus', dir: 'less', met: false },
    ])
    const score = (r: ReturnType<typeof ok>) => r.rows.find((row) => row.slug === 'c-fresh')?.score
    expect(score(result)).toBeLessThan(score(ok(query({ vibes: ['clean'] }))) ?? 0)
  })

  it('reports a word outside the lexicon, prototype keys included', () => {
    const result = ok(query({ anchor: 'w-only', vibes: ['constructor', 'gloomy'] }))
    expect(result.vibes).toEqual([])
    expect(result.unsupported).toEqual(['constructor', 'gloomy'])
  })

  it('moves toward fresher perfumes for summer days and warmer ones for winter nights', () => {
    const first = (context: ParsedQuery['context']) =>
      ok(query({ adjust: [{ accord: 'citrus', dir: 'more' }], context, filters: { note: 'lemon' } }))
        .rows[0]!.slug
    expect(first({ season: 'summer', time: 'day' })).toBe('c-fresh')
    expect(first({ season: 'winter', time: 'night' })).toBe('c-warm')
  })
})
