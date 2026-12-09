import { describe, expect, it } from 'vitest'
import { FOR_YOU_LIMIT, MAX_BECAUSE, rankForYou } from '../src/for-you'
import { buildTaste, MIN_RATINGS, tasteProfile, tasteSignals, type TasteRating } from '../src/taste'
import type { FeatureVector } from '../src/types'

function vec(id: string, accords: string[], notes: string[]): FeatureVector {
  return {
    perfume: { id, brand: 'B', name: `N-${id}`, notes: { top: [], middle: [], base: [] }, accords },
    accords: Object.fromEntries(accords.map((a) => [a, 1])),
    notes: Object.fromEntries(notes.map((n) => [n, 1])),
    family: 'woods',
    dims: null,
    completeness: 1,
  }
}

const woody = (id: string, note: string) => vec(id, ['woody', 'smoky'], ['cedar', note])
const sweet = (id: string) => vec(id, ['gourmand', 'sweet'], ['vanilla', 'caramel'])

const RATED = [woody('w1', 'oud'), woody('w2', 'vetiver'), sweet('s1')]
const CANDIDATES = [
  woody('c-oud', 'oud'),
  vec('c-mixed', ['woody', 'sweet'], ['cedar', 'vanilla']),
  sweet('c-sweet'),
  vec('c-citrus', ['citrus'], ['lemon']),
]
const ALL = [...RATED, ...CANDIDATES]
const byId = new Map(ALL.map((v) => [v.perfume.id, v]))
const lookup = (id: string) => byId.get(id)

function rank(ratings: TasteRating[], wishlist: string[] = []) {
  const signals = tasteSignals(ratings, wishlist)
  return rankForYou(buildTaste(signals, lookup), signals, lookup, ALL)
}

const LOVE_WOODS: TasteRating[] = [
  { id: 'w1', score: 2 },
  { id: 'w2', score: 1 },
  { id: 's1', score: -2 },
]

describe('rankForYou', () => {
  it('leaves out every perfume the user rated or wishlisted', () => {
    const ids = rank(LOVE_WOODS, ['c-citrus']).map((r) => r.id)
    expect(ids).not.toContain('w1')
    expect(ids).not.toContain('s1')
    expect(ids).not.toContain('c-citrus')
    expect(ids.sort()).toEqual(['c-mixed', 'c-oud', 'c-sweet'])
  })

  it('leaves out wardrobe perfumes without letting them pull', () => {
    const signals = tasteSignals(LOVE_WOODS, [])
    const taste = buildTaste(signals, lookup)
    const ids = rankForYou(taste, signals, lookup, ALL, ['c-oud']).map((r) => r.id)
    expect(ids).not.toContain('c-oud')
    expect(ids).toContain('c-mixed')
  })

  it('ranks what the taste loves first and what it dislikes last', () => {
    const ids = rank(LOVE_WOODS).map((r) => r.id)
    expect(ids[0]).toBe('c-oud')
    expect(ids.at(-1)).toBe('c-sweet')
  })

  it("explains a row with the user's closest loved or liked perfumes", () => {
    const top = rank(LOVE_WOODS)[0]!
    expect(top.because.map((s) => s.id)).toEqual(['w1', 'w2'])
    expect(top.because[0]).toMatchObject({ name: 'N-w1', weight: 2, source: 'rating' })
  })

  it('never cites a disliked, meh or wishlisted perfume as the reason', () => {
    const rows = rank([...LOVE_WOODS, { id: 'c-mixed', score: 0 }], ['c-citrus'])
    for (const row of rows) {
      expect(row.because.length).toBeLessThanOrEqual(MAX_BECAUSE)
      for (const source of row.because) expect(['w1', 'w2']).toContain(source.id)
    }
  })

  it('cites nobody when no loved perfume shares an accord or a note with it', () => {
    const odd = vec('c-odd', ['aquatic'], ['seaweed'])
    const signals = tasteSignals([{ id: 'w1', score: 2 }], [])
    const rows = rankForYou(buildTaste(signals, lookup), signals, lookup, [odd])
    expect(rows).toMatchObject([{ id: 'c-odd', because: [] }])
  })

  it('names the liked and disliked accords a candidate carries', () => {
    const mixed = rank(LOVE_WOODS).find((r) => r.id === 'c-mixed')!
    expect(mixed.accords).toEqual(['woody'])
    expect(mixed.avoid).toEqual(['sweet'])
  })

  it('carries the corpus family and the perfume byline', () => {
    expect(rank(LOVE_WOODS)[0]).toMatchObject({ name: 'N-c-oud', brand: 'B', family: 'woods' })
  })

  it('is empty when the taste has no vector', () => {
    expect(rank([{ id: 'w1', score: 0 }])).toEqual([])
  })

  it(`returns at most ${FOR_YOU_LIMIT} rows`, () => {
    const many = Array.from({ length: FOR_YOU_LIMIT + 5 }, (_, i) => woody(`m${i}`, 'oud'))
    const signals = tasteSignals([{ id: 'w1', score: 2 }], [])
    const taste = buildTaste(signals, lookup)
    expect(rankForYou(taste, signals, lookup, many)).toHaveLength(FOR_YOU_LIMIT)
  })
})

describe('tasteProfile forYou', () => {
  const filler = Array.from({ length: MIN_RATINGS }, (_, i) => woody(`f${i}`, 'oud'))
  const corpus = [...filler, ...CANDIDATES]
  const map = new Map(corpus.map((v) => [v.perfume.id, v]))
  const look = (id: string) => map.get(id)
  const ratings = filler.map((v) => ({ id: v.perfume.id, score: 2 }))

  it('holds the list back below the minimum', () => {
    expect(tasteProfile(ratings.slice(1), [], look, corpus).forYou).toEqual([])
  })

  it('lists unrated candidates at the minimum', () => {
    const { forYou } = tasteProfile(ratings, [], look, corpus)
    expect(forYou.map((r) => r.id)).toContain('c-oud')
    expect(forYou.every((r) => !r.id.startsWith('f'))).toBe(true)
  })
})
