import { describe, it, expect } from 'vitest'
import { ApiError, isUnauthorized, pigmentOf, toPyramid, toSimilarRows } from './api'
import type { SimilarApiRow } from './api'

const row = (over: Partial<SimilarApiRow>): SimilarApiRow => ({
  slug: 'santal-33-le-labo',
  name: 'Santal 33',
  brand: 'Le Labo',
  concentration: 'EDP',
  releaseYear: 2011,
  family: 'woods',
  score: 0.82,
  raw: 0.82,
  penalty: 0,
  components: { accords: 0.9, notes: 0.8, family: 0.7, dims: 0.9 },
  explanation: {
    shares: {
      notes: [{ name: 'sandalwood', share: 0.3 }],
      accords: ['woody'],
      noteShare: 0.3,
      accordShare: 0.2,
    },
    differs: { dims: [], adds: [], lacks: [] },
    dataNotes: [],
  },
  ...over,
})

describe('pigmentOf — API family → domain pigment', () => {
  it('keeps all ten domain pigments, fruity, leather and amber included', () => {
    for (const id of [
      'citrus', 'fruity', 'fresh', 'whiteflower', 'spices',
      'woods', 'leather', 'amber', 'gourmand', 'animalic',
    ]) {
      expect(pigmentOf(id)).toBe(id)
    }
  })
  it('returns null for missing, unknown or prototype-key families', () => {
    expect(pigmentOf(undefined)).toBeNull()
    expect(pigmentOf(null)).toBeNull()
    expect(pigmentOf('mystery')).toBeNull()
    expect(pigmentOf('constructor')).toBeNull()
  })
})

describe('toSimilarRows — API neighbour → panel row', () => {
  it('projects the final score to a 0–100 bar and a closeness bucket', () => {
    const rows = toSimilarRows([
      row({ score: 0.82 }),
      row({ slug: 'oud-wood-tom-ford', name: 'Oud Wood', score: 0.5 }),
      row({ slug: 'encre-noire-lalique', name: 'Encre Noire', score: 0.22 }),
    ])
    expect(rows).toMatchObject([
      { slug: 'santal-33-le-labo', closeness: 'very close', score: 82 },
      { slug: 'oud-wood-tom-ford', closeness: 'close', score: 50 },
      { slug: 'encre-noire-lalique', closeness: 'related', score: 22 },
    ])
  })
  it('carries the domain pigment through so the dot gets its own colour', () => {
    expect(toSimilarRows([row({})])[0]?.family).toBe('woods')
    expect(toSimilarRows([row({ family: 'amber' })])[0]?.family).toBe('amber')
    expect(toSimilarRows([row({ family: 'mystery' })])[0]?.family).toBeNull()
  })
  it('passes the explanation through untouched', () => {
    const r = row({})
    expect(toSimilarRows([r])[0]?.explanation).toBe(r.explanation)
  })
  it('uses the penalised score, not raw, so bars follow the rank order', () => {
    expect(toSimilarRows([row({ raw: 0.9, score: 0.45 })])[0]).toMatchObject({
      closeness: 'close',
      score: 45,
    })
  })
  it('caps the bar at 100', () => {
    expect(toSimilarRows([row({ score: 1 })])[0]?.score).toBe(100)
    expect(toSimilarRows([row({ score: 1.2 })])[0]?.score).toBe(100)
  })
})

describe('isUnauthorized', () => {
  it('is true only for a 401 ApiError', () => {
    expect(isUnauthorized(new ApiError('unauthorized', 401))).toBe(true)
    expect(isUnauthorized(new ApiError('unknown fragrance', 404))).toBe(false)
    expect(isUnauthorized(new Error('unauthorized'))).toBe(false)
  })
})

describe('toPyramid — DB notes → pyramid tiers', () => {
  it('leads each layer with its first note and moves the rest to "more"', () => {
    const { tiers, more } = toPyramid({
      top: ['Bergamot', 'Lemon'],
      middle: ['Pineapple'],
      base: ['Birch', 'Musk'],
      unspecified: [],
    })
    expect(tiers).toEqual([
      { pos: 'first 15 min', name: 'Bergamot', tone: 1 },
      { pos: 'a few hours', name: 'Pineapple', tone: 2 },
      { pos: 'until it fades', name: 'Birch', tone: 3 },
    ])
    expect(more).toEqual(['Lemon', 'Musk'])
  })
  it('shows no tiers for a flat note list', () => {
    const { tiers, more } = toPyramid({ top: [], middle: [], base: [], unspecified: ['Oud', 'Rose'] })
    expect(tiers).toEqual([])
    expect(more).toEqual(['Oud', 'Rose'])
  })
})
