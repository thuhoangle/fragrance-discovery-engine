import { describe, expect, it } from 'vitest'
import { accordPatternWords, bucketWords, favouriteWords, toInsightsRequest } from './insights'

const row = (slug: string | null, season: string | null, occasion: string | null) => ({
  worn_at: '2026-12-01T09:00:00Z',
  season,
  occasion,
  fragrances: slug ? { slug } : null,
})

describe('toInsightsRequest', () => {
  it('drops wears whose perfume is gone and keeps the labels', () => {
    expect(toInsightsRequest([row('a', 'summer', null), row(null, 'winter', 'work')])).toEqual({
      wears: [{ slug: 'a', season: 'summer', occasion: null }],
    })
  })

  it('makes the same request whatever order the rows arrive in', () => {
    const rows = [row('b', 'winter', 'work'), row('a', 'summer', null), row('a', null, 'date')]
    const one = toInsightsRequest(rows)
    const two = toInsightsRequest([...rows].reverse())
    expect(JSON.stringify(one)).toBe(JSON.stringify(two))
  })
})

describe('bucketWords', () => {
  it('reads seasons and known occasions in plain words', () => {
    expect(bucketWords('season', 'summer')).toBe('in summer')
    expect(bucketWords('occasion', 'work')).toBe('at work')
    expect(bucketWords('occasion', 'date')).toBe('on dates')
  })

  it('falls back for a label the app does not write', () => {
    expect(bucketWords('occasion', 'gym')).toBe('for gym')
  })
})

describe('pattern words', () => {
  it('states the accord pattern with its counts', () => {
    const words = accordPatternWords({
      dimension: 'season',
      bucket: 'summer',
      accord: 'citrus',
      share: 5 / 6,
      overall: 0.4,
      wears: 6,
      perfumes: [],
    })
    expect(words).toEqual({
      headline: 'in summer you reach for citrus',
      detail: '5 of 6 wears, against 40% of all your wears',
    })
  })

  it('states the favourite with its counts', () => {
    const perfume = { id: 'a', name: 'A', brand: 'B', count: 4 }
    expect(favouriteWords({ dimension: 'occasion', bucket: 'work', perfume, wears: 7 })).toEqual({
      headline: 'at work you mostly wear',
      detail: '4 of 7 wears',
    })
  })
})
