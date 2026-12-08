import { describe, it, expect } from 'vitest'
import {
  completenessPenalty,
  cosine,
  FAMILY_MISMATCH,
  PENALTY_FLOOR,
  similarity,
} from '../src/similarity'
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
    const r = similarity(dense, sparse)
    expect(r.completeness).toBe(0.4)
    expect(r.penalty).toBeCloseTo(completenessPenalty(0.4))
    expect(r.penalty).toBeLessThan(1)
    expect(r.score).toBeCloseTo(similarity(dense, dense).score * r.penalty)
  })

  it('dims similarity falls off with distance on the [-1,1]² plane', () => {
    const a = v({ dims: [0, 0] })
    const close = v({ dims: [0.2, 0] })
    const far = v({ dims: [1, 1] })
    expect(similarity(a, close).components.dims).toBeGreaterThan(similarity(a, far).components.dims)
    expect(similarity(a, a).components.dims).toBe(1)
  })
})

describe('completenessPenalty', () => {
  it('keeps the full score at full data and the floor at none', () => {
    expect(completenessPenalty(1)).toBe(1)
    expect(completenessPenalty(0)).toBe(PENALTY_FLOOR)
    expect(completenessPenalty(0.5, 0.5)).toBeCloseTo(0.75)
    expect(completenessPenalty(0.4, 0)).toBeCloseTo(0.4)
  })

  it('clamps out-of-range completeness instead of extrapolating', () => {
    expect(completenessPenalty(1.7)).toBe(1)
    expect(completenessPenalty(-0.3)).toBe(PENALTY_FLOOR)
  })

  it('never decreases as completeness grows', () => {
    let last = -Infinity
    for (let c = 0; c <= 1.0001; c += 0.05) {
      const p = completenessPenalty(c)
      expect(p).toBeGreaterThanOrEqual(last)
      last = p
    }
  })
})

/** Seeded so a failure reproduces; no property-testing dependency for ~40 lines. */
function rng(seed: number): () => number {
  let x = seed >>> 0
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0
    return x / 2 ** 32
  }
}

function randomVector(next: () => number, id: string): FeatureVector {
  const pick = (pool: string[]) =>
    Object.fromEntries(pool.filter(() => next() < 0.4).map((k) => [k, 0.2 + next() * 2]))
  const families = ['woods', 'citrus', 'amber', undefined]
  return v({
    perfume: { id, brand: 'B', name: id, notes: { top: [], middle: [], base: [] }, accords: [] },
    notes: pick(['rose', 'oud', 'vanilla', 'bergamot', 'cedar', 'musk', 'iris', 'amber']),
    // accords are presence-only, as buildFeatures makes them
    accords: Object.fromEntries(
      Object.keys(pick(['woody', 'floral', 'citrus', 'smoky', 'sweet'])).map((k) => [k, 1]),
    ),
    family: families[Math.floor(next() * families.length)],
    dims: next() < 0.8 ? [next() * 2 - 1, next() * 2 - 1] : null,
    completeness: next(),
  })
}

describe('similarity properties (300 seeded random pairs)', () => {
  const next = rng(20261209)
  const pairs = Array.from({ length: 300 }, (_, i) => [
    randomVector(next, `a${i}`),
    randomVector(next, `b${i}`),
  ])

  it('is symmetric: sim(a, b) = sim(b, a), every component included', () => {
    for (const [a, b] of pairs) {
      const ab = similarity(a!, b!)
      const ba = similarity(b!, a!)
      expect(ba.score).toBeCloseTo(ab.score, 12)
      for (const k of ['accords', 'notes', 'family', 'dims'] as const) {
        expect(ba.components[k]).toBeCloseTo(ab.components[k], 12)
      }
    }
  })

  it('stays in [0, 1] and never exceeds the raw score', () => {
    for (const [a, b] of pairs) {
      const r = similarity(a!, b!)
      expect(r.score).toBeGreaterThanOrEqual(0)
      expect(r.score).toBeLessThanOrEqual(r.raw + 1e-12)
      expect(r.raw).toBeLessThanOrEqual(1 + 1e-12)
    }
  })

  it('self-similarity equals the penalty when every component is known', () => {
    let checked = 0
    for (const [a] of pairs) {
      const known =
        Object.keys(a!.notes).length > 0 &&
        Object.keys(a!.accords).length > 0 &&
        a!.family !== undefined &&
        a!.dims !== null
      if (!known) continue
      expect(similarity(a!, a!).score).toBeCloseTo(completenessPenalty(a!.completeness), 12)
      const dense = { ...a!, completeness: 1 }
      expect(similarity(dense, dense).score).toBeCloseTo(1, 12)
      checked++
    }
    expect(checked).toBeGreaterThan(50)
  })

  it('a less complete side never raises the score', () => {
    for (const [a, b] of pairs) {
      const full = similarity({ ...a!, completeness: 1 }, { ...b!, completeness: 1 })
      expect(similarity(a!, b!).score).toBeLessThanOrEqual(full.score + 1e-12)
    }
  })
})
