import { describe, it, expect } from 'vitest'
import { webFamily, toSimilarRows, whyForTopMatch } from './api'
import type { SimilarApiRow } from './api'

const row = (over: Partial<SimilarApiRow>): SimilarApiRow => ({
  id: 'x',
  name: 'Santal 33',
  brand: 'Le Labo',
  concentration: 'EDP',
  releaseYear: 2011,
  family: 'woody',
  score: 0.82,
  raw: 0.82,
  penalty: 0,
  components: { accords: 0.9, notes: 0.8, family: 0.7, dims: 0.9 },
  why: ['woody', 'sandalwood'],
  ...over,
})

describe('webFamily — domain token → web wheel colour', () => {
  it('maps known tokens and defaults unknowns to woods', () => {
    expect(webFamily('citrus')).toBe('citrus')
    expect(webFamily('aquatic')).toBe('fresh')
    expect(webFamily('floral')).toBe('whiteflower')
    expect(webFamily('gourmand')).toBe('gourmand')
    expect(webFamily('smoky')).toBe('spices')
    expect(webFamily('animal')).toBe('animalic')
  })
  it('defaults missing / unknown families to woods', () => {
    expect(webFamily(undefined)).toBe('woods')
    expect(webFamily('mystery')).toBe('woods')
  })
})

describe('toSimilarRows — API neighbor → panel row', () => {
  it('projects raw score to a 0–100 bar and a closeness bucket', () => {
    const rows = toSimilarRows([
      row({ raw: 0.82 }),
      row({ name: 'Oud Wood', raw: 0.5 }),
      row({ name: 'Encre Noire', raw: 0.22 }),
    ])
    expect(rows).toMatchObject([
      { name: 'Santal 33', closeness: 'very close', score: 82 },
      { name: 'Oud Wood', closeness: 'close', score: 50 },
      { name: 'Encre Noire', closeness: 'related', score: 22 },
    ])
  })
  it('carries the mapped wheel family so the dot keeps its colour', () => {
    expect(toSimilarRows([row({})])[0]?.family).toBe('woods')
    expect(toSimilarRows([row({ family: 'citrus' })])[0]?.family).toBe('citrus')
  })
  it('clamps a raw >= 1 to a full bar', () => {
    expect(toSimilarRows([row({ raw: 1 })])[0]?.score).toBe(100)
  })
})

describe('whyForTopMatch — why chips', () => {
  it('uses the top neighbor’s shared traits', () => {
    expect(whyForTopMatch([row({ why: ['woody', 'smoky'] })])).toEqual(['woody', 'smoky'])
  })
  it('falls back to a friendly line when the engine returns none', () => {
    expect(whyForTopMatch([row({ why: [] })])).toEqual(['ranked by the domain engine'])
  })
  it('returns empty for no neighbors', () => {
    expect(whyForTopMatch([])).toEqual([])
  })
})