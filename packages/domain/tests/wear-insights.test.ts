import { describe, expect, it } from 'vitest'
import type { FeatureVector } from '../src/types'
import {
  MAX_PATTERNS,
  MIN_BUCKET_WEARS,
  MIN_WEARS,
  wearInsights,
  type WearInput,
} from '../src/wear-insights'

function vec(id: string, accords: string[]): FeatureVector {
  return {
    perfume: { id, brand: 'B', name: id, notes: { top: [], middle: [], base: [] }, accords },
    accords: Object.fromEntries(accords.map((a) => [a, 1])),
    notes: {},
    family: undefined,
    dims: null,
    completeness: 1,
  }
}

const CORPUS = new Map(
  [
    vec('lemon', ['citrus', 'fresh']),
    vec('lime', ['citrus', 'green']),
    vec('oud', ['woody', 'oriental']),
    vec('amber', ['oriental', 'sweet']),
  ].map((v) => [v.perfume.id, v]),
)
const lookup = (id: string) => CORPUS.get(id)

const wear = (id: string, season: string | null, occasion: string | null = null): WearInput => ({
  id,
  season,
  occasion,
})
const times = (n: number, w: WearInput): WearInput[] => Array.from({ length: n }, () => w)

/** Citrus in summer, oriental in winter: 6 + 6 wears. */
const SEASONAL = [
  ...times(4, wear('lemon', 'summer', 'work')),
  ...times(2, wear('lime', 'summer', 'everyday')),
  ...times(3, wear('oud', 'winter', 'evening')),
  ...times(3, wear('amber', 'winter', 'evening')),
]

describe('wearInsights', () => {
  it('shows nothing below the minimum and says how many wears are left', () => {
    const result = wearInsights(SEASONAL.slice(0, MIN_WEARS - 1), lookup)
    expect(result).toEqual({ wearCount: MIN_WEARS - 1, needed: 1, accords: [], favourites: [] })
  })

  it('drops wears of perfumes the corpus does not hold before counting', () => {
    const result = wearInsights([...SEASONAL.slice(0, 9), wear('merged-copy', 'summer')], lookup)
    expect(result.wearCount).toBe(9)
    expect(result.needed).toBe(1)
  })

  it('finds the accord a season leans on, with the perfumes behind it', () => {
    const { accords } = wearInsights(SEASONAL, lookup)
    const summer = accords.find((p) => p.dimension === 'season' && p.bucket === 'summer')
    expect(summer).toMatchObject({ accord: 'citrus', share: 1, overall: 0.5, wears: 6 })
    expect(summer?.perfumes).toEqual([
      { id: 'lemon', name: 'lemon', brand: 'B', count: 4 },
      { id: 'lime', name: 'lime', brand: 'B', count: 2 },
    ])
    expect(accords.some((p) => p.bucket === 'winter' && p.accord === 'oriental')).toBe(true)
  })

  it('ignores an accord that is common everywhere, however common in one bucket', () => {
    const everywhere = [
      ...times(6, wear('lemon', 'summer')),
      ...times(6, wear('lime', 'winter')),
    ]
    const { accords } = wearInsights(everywhere, lookup)
    expect(accords.some((p) => p.accord === 'citrus')).toBe(false)
  })

  it(`skips a bucket with fewer than ${MIN_BUCKET_WEARS} wears`, () => {
    const thin = [
      ...times(MIN_BUCKET_WEARS - 1, wear('lemon', 'summer')),
      ...times(8, wear('oud', 'winter')),
    ]
    const { accords, favourites } = wearInsights(thin, lookup)
    expect(accords.some((p) => p.bucket === 'summer')).toBe(false)
    expect(favourites.some((p) => p.bucket === 'summer')).toBe(false)
  })

  it('names the favourite for an occasion when one perfume dominates it', () => {
    const { favourites } = wearInsights(SEASONAL, lookup)
    const evening = favourites.find((p) => p.dimension === 'occasion' && p.bucket === 'evening')
    expect(evening).toMatchObject({ wears: 6, perfume: { count: 3 } })
    // 'work' has only 4 wears: below the bucket minimum.
    expect(favourites.some((p) => p.bucket === 'work')).toBe(false)
  })

  it('names no favourite when wears are spread thin', () => {
    const spread = [
      ...times(2, wear('lemon', 'summer')),
      ...times(2, wear('lime', 'summer')),
      ...times(2, wear('oud', 'summer')),
      ...times(2, wear('amber', 'summer')),
      ...times(2, wear('oud', 'winter')),
    ]
    const { favourites } = wearInsights(spread, lookup)
    expect(favourites.some((p) => p.bucket === 'summer')).toBe(false)
  })

  it('leaves unlabelled wears out of the buckets but in the count', () => {
    const result = wearInsights([...SEASONAL, ...times(4, wear('oud', null))], lookup)
    expect(result.wearCount).toBe(SEASONAL.length + 4)
  })

  it(`reports at most ${MAX_PATTERNS} of each kind, strongest first`, () => {
    const { accords } = wearInsights(SEASONAL, lookup)
    expect(accords.length).toBeLessThanOrEqual(MAX_PATTERNS)
    const lifts = accords.map((p) => p.share - p.overall)
    expect([...lifts].sort((a, b) => b - a)).toEqual(lifts)
  })
})
