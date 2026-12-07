import { describe, it, expect } from 'vitest'
import { buildFeatures } from '../src/features'
import { rankSimilar, SEED } from '../src'

describe('buildFeatures', () => {
  it('derives a family from the first family-like accord', () => {
    const { vectors } = buildFeatures(SEED)
    const sycomore = vectors.find((v2) => v2.perfume.id === 'sycomore')
    expect(sycomore?.family).toBe('woody')
  })

  it('computes dims within [-1,1] for fragrances with loadable accords', () => {
    const { vectors } = buildFeatures(SEED)
    for (const vec of vectors) {
      if (vec.dims === null) continue
      expect(vec.dims[0]).toBeGreaterThanOrEqual(-1)
      expect(vec.dims[0]).toBeLessThanOrEqual(1)
      expect(vec.dims[1]).toBeGreaterThanOrEqual(-1)
      expect(vec.dims[1]).toBeLessThanOrEqual(1)
    }
  })

  it('gives sparse notes a lower completeness than a full pyramid', () => {
    const { vectors } = buildFeatures(SEED)
    // sauvage has few notes; sycomore a fuller pyramid
    const sycomore = vectors.find((v2) => v2.perfume.id === 'sycomore')!.completeness
    const sauvage = vectors.find((v2) => v2.perfume.id === 'sauvage')!.completeness
    expect(sycomore).toBeGreaterThan(sauvage)
  })
})

describe('rankSimilar on the seed corpus', () => {
  it('ranks a same-family woody neighbour above unrelated families for Sycomore', () => {
    const rows = rankSimilar('sycomore', SEED)
    expect(rows.length).toBe(SEED.length - 1)
    const ids = rows.map((r) => r.perfume.id)
    const encreIdx = ids.indexOf('encre-noire')
    const terreIdx = ids.indexOf('terre')
    const gourmandIdx = ids.indexOf('lavie-est-belle')
    // both woody, note overlap (vetiver/cedar) — strictly above citrus and gourmand
    expect(encreIdx).toBeLessThan(terreIdx)
    expect(encreIdx).toBeLessThan(gourmandIdx)
    for (const row of rows) {
      expect(row.result.score).toBeGreaterThanOrEqual(0)
      expect(row.result.score).toBeLessThanOrEqual(1)
    }
  })

  it('returns an empty list for an unknown base id', () => {
    expect(rankSimilar('does-not-exist', SEED)).toEqual([])
  })
})
