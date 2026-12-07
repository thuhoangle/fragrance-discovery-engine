import { describe, it, expect } from 'vitest'
import { cosine, FAMILY_MISMATCH, sharedGround, similarity } from '../src/similarity'
import type { FeatureVector } from '../src/types'

const v = (over: Partial<FeatureVector> = {}): FeatureVector => ({
  perfume: {
    id: 'x',
    brand: 'B',
    name: 'X',
    notes: { top: [], middle: [], base: [] },
    accords: [],
  },
  accords: {},
  notes: {},
  family: undefined,
  dims: null,
  completeness: 1,
  ...over,
})

describe('cosine', () => {
  it('returns null when either side is empty', () => {
    expect(cosine({}, { a: 1 })).toBeNull()
    expect(cosine({ a: 1 }, {})).toBeNull()
  })

  it('returns 1 for identical weight vectors', () => {
    expect(cosine({ a: 1, b: 2 }, { a: 1, b: 2 })).toBeCloseTo(1)
  })

  it('returns 0 for disjoint vectors', () => {
    expect(cosine({ a: 1 }, { b: 1 })).toBeCloseTo(0)
  })

  it('uses the smaller vector to iterate, giving the same dot product', () => {
    expect(cosine({ a: 1, b: 1 }, { a: 1 })).toBeCloseTo(Math.SQRT1_2)
  })
})

describe('similarity components', () => {
  it('treats an unknown (empty) component as neutral 0.5, not maximally dissimilar', () => {
    const a = v({ family: 'woody' })
    const b = v({ family: 'woody' }) // identical families, empty notes/accords/dims
    const r = similarity(a, b)
    expect(r.components.notes).toBe(0.5)
    expect(r.components.accords).toBe(0.5)
    expect(r.components.dims).toBe(0.5)
  })

  it('scores same-family higher than different-family', () => {
    const same = similarity(v({ family: 'woody' }), v({ family: 'woody' }))
    const diff = similarity(v({ family: 'woody' }), v({ family: 'citrus' }))
    expect(same.components.family).toBe(1)
    expect(diff.components.family).toBe(FAMILY_MISMATCH)
    expect(same.score).toBeGreaterThan(diff.score)
  })

  it('identical vectors get score ~1', () => {
    const f = v({ family: 'woody', dims: [0, 0], notes: { cedar: 1 }, accords: { woody: 1 } })
    expect(similarity(f, { ...f, perfume: { ...f.perfume, id: 'y' } }).score).toBeCloseTo(1, 4)
  })

  it('completeness penalty scales the score down for sparse perfumes', () => {
    const dense = v({ family: 'woody', completeness: 1 })
    const sparse = v({ family: 'woody', completeness: 0.4 })
    expect(similarity(dense, sparse).penalty).toBe(0.4)
    expect(similarity(dense, sparse).score).toBeCloseTo(similarity(dense, dense).score * 0.4)
  })

  it('dims similarity falls off with distance on the [-1,1]² plane', () => {
    const a = v({ dims: [0, 0] })
    const close = v({ dims: [0.2, 0] })
    const far = v({ dims: [1, 1] })
    expect(similarity(a, close).components.dims).toBeGreaterThan(similarity(a, far).components.dims)
    expect(similarity(a, a).components.dims).toBe(1)
  })
})

describe('sharedGround', () => {
  const a = v({ accords: { woody: 1, smoky: 1 }, notes: { vetiver: 1, cedar: 1, amber: 1 } })

  it('returns accords and notes present on both sides', () => {
    const b = v({ accords: { woody: 1, citrus: 1 }, notes: { vetiver: 1, bergamot: 1 } })
    expect(sharedGround(a, b).accords).toEqual(['woody'])
    expect(sharedGround(a, b).notes).toEqual(['vetiver'])
  })

  it('contributes nothing when the other side is empty (unknown)', () => {
    expect(sharedGround(a, v()).accords).toEqual([])
    expect(sharedGround(a, v()).notes).toEqual([])
  })

  it('is symmetric', () => {
    const b = v({ accords: { woody: 1 }, notes: { amber: 1 } })
    expect(sharedGround(a, b)).toEqual(sharedGround(b, a))
  })
})
