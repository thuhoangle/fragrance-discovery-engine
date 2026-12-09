import { describe, expect, it } from 'vitest'
import {
  parseDiscoverSearch,
  suggestAdjusts,
  toDiscoverParams,
  toDiscoverSearch,
  toggleAdjust,
  toParsedQuery,
  type DiscoverCard,
  type DiscoverParams,
  type DiscoverRowApi,
} from '@/lib/discover'

const card = (slug: string, accords: string[]): DiscoverCard => ({
  slug,
  name: slug,
  brand: 'House',
  concentration: null,
  releaseYear: null,
  family: null,
  accords,
})
const row = (slug: string, accords: string[]): DiscoverRowApi => ({
  ...card(slug, accords),
  score: 0.5,
  adjusted: [],
})
const params = (parts: Partial<DiscoverParams> = {}): DiscoverParams => ({
  more: [],
  less: [],
  ...parts,
})

describe('parseDiscoverSearch', () => {
  it('accepts a list as an array, a string or a number', () => {
    expect(parseDiscoverSearch({ like: 212, more: 'citrus', less: ['vanilla', ' ', 'vanilla'] })).toEqual({
      like: '212',
      more: ['citrus'],
      less: ['vanilla'],
    })
  })

  it('keeps only known seasons and times, and only "more" for an accord in both lists', () => {
    expect(
      parseDiscoverSearch({ season: 'monsoon', time: 'night', more: ['citrus'], less: ['citrus'] }),
    ).toEqual({ time: 'night', more: ['citrus'] })
  })

  it('drops what the API would reject: overlong values and adjustments past the cap', () => {
    const many = Array.from({ length: 12 }, (_, i) => `accord${i}`)
    const parsed = parseDiscoverSearch({ more: many.slice(0, 6), less: many.slice(6), note: 'x'.repeat(61) })
    expect((parsed.more?.length ?? 0) + (parsed.less?.length ?? 0)).toBe(8)
    expect(parsed.note).toBeUndefined()
    expect(parseDiscoverSearch({ like: 'x'.repeat(101) }).like).toBeUndefined()
  })

  it('round-trips through params without putting empty lists in the URL', () => {
    const search = parseDiscoverSearch({ like: 'eau-duelle', family: 'woods' })
    expect(toDiscoverSearch(toDiscoverParams(search))).toEqual({ like: 'eau-duelle', family: 'woods' })
  })
})

describe('toParsedQuery', () => {
  it('builds the engine query from the URL params', () => {
    expect(
      toParsedQuery(params({ like: 'eau-duelle', more: ['citrus'], less: ['vanilla'], season: 'summer', note: 'lemon' })),
    ).toEqual({
      anchor: 'eau-duelle',
      adjust: [
        { accord: 'citrus', dir: 'more' },
        { accord: 'vanilla', dir: 'less' },
      ],
      context: { season: 'summer' },
      filters: { note: 'lemon' },
      vibes: [],
    })
  })
})

describe('toggleAdjust', () => {
  it('adds, switches direction and removes', () => {
    const added = toggleAdjust(params(), 'vanilla', 'less')
    expect(added).toMatchObject({ less: ['vanilla'], more: [] })
    const switched = toggleAdjust(added, 'vanilla', 'more')
    expect(switched).toMatchObject({ less: [], more: ['vanilla'] })
    expect(toggleAdjust(switched, 'vanilla', 'more')).toMatchObject({ less: [], more: [] })
  })
})

describe('suggestAdjusts', () => {
  it("offers less of the anchor's accords and more of what the results add", () => {
    const anchor = card('eau-duelle', ['vanilla', 'spicy'])
    const rows = [row('a', ['woody', 'spicy']), row('b', ['woody', 'citrus']), row('c', ['citrus', 'woody'])]
    expect(suggestAdjusts(anchor, rows, params({ less: ['spicy'] }))).toEqual({
      less: ['vanilla'],
      more: ['woody', 'citrus'],
    })
  })
})
