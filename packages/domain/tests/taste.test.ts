import { describe, expect, it } from 'vitest'
import { cosine, similarity } from '../src/similarity'
import {
  buildTaste,
  MAX_ACCORD_SOURCES,
  MIN_RATINGS,
  ratingsNeeded,
  tasteProfile,
  tasteSignals,
  WISHLIST_WEIGHT,
  type TasteSignal,
} from '../src/taste'
import type { FeatureVector } from '../src/types'

function vec(
  id: string,
  accords: string[],
  notes: Record<string, number>,
  dims: [number, number] | null = null,
): FeatureVector {
  return {
    perfume: { id, brand: 'B', name: id, notes: { top: [], middle: [], base: [] }, accords },
    accords: Object.fromEntries(accords.map((a) => [a, 1])),
    notes,
    family: undefined,
    dims,
    completeness: 1,
  }
}

const WOODY = vec('woody', ['woody', 'smoky'], { cedar: 2, vetiver: 1 }, [0.5, 0.2])
const CITRUS = vec('citrus', ['citrus', 'fresh'], { bergamot: 1, lemon: 1 }, [-0.8, -0.4])
const ROSE = vec('rose', ['floral', 'powdery'], { rose: 2, iris: 1 }, [0.1, -0.3])
const CORPUS = new Map([WOODY, CITRUS, ROSE].map((v) => [v.perfume.id, v]))
const lookup = (id: string) => CORPUS.get(id)

const rating = (id: string, weight: number): TasteSignal => ({ id, weight, source: 'rating' })

function norm(v: Record<string, number>): number {
  return Math.sqrt(Object.values(v).reduce((s, x) => s + x * x, 0))
}

describe('tasteSignals', () => {
  it('weights wishlist entries below a like', () => {
    expect(tasteSignals([], ['rose'])).toEqual([
      { id: 'rose', weight: WISHLIST_WEIGHT, source: 'wishlist' },
    ])
    expect(WISHLIST_WEIGHT).toBeGreaterThan(0)
    expect(WISHLIST_WEIGHT).toBeLessThan(1)
  })

  it('keeps only the rating when a perfume is rated and wishlisted', () => {
    const signals = tasteSignals([{ id: 'rose', score: -2 }], ['rose', 'citrus', 'citrus'])
    expect(signals).toEqual([
      { id: 'rose', weight: -2, source: 'rating' },
      { id: 'citrus', weight: WISHLIST_WEIGHT, source: 'wishlist' },
    ])
  })
})

describe('ratingsNeeded', () => {
  it('counts down to zero and never goes negative', () => {
    expect(ratingsNeeded(0)).toBe(MIN_RATINGS)
    expect(ratingsNeeded(MIN_RATINGS - 3)).toBe(3)
    expect(ratingsNeeded(MIN_RATINGS)).toBe(0)
    expect(ratingsNeeded(MIN_RATINGS + 5)).toBe(0)
  })
})

describe('buildTaste', () => {
  it('has no vector and no pulls with no signals', () => {
    const taste = buildTaste([], lookup)
    expect(taste).toEqual({ vector: null, liked: [], disliked: [], ratingCount: 0, missing: [] })
  })

  it('counts "meh" toward the rating total but lets it move nothing', () => {
    const taste = buildTaste([rating('woody', 0), rating('rose', 0)], lookup)
    expect(taste.vector).toBeNull()
    expect(taste.ratingCount).toBe(2)
    expect(taste.liked).toEqual([])
  })

  it('with one love, points exactly at that perfume', () => {
    const taste = buildTaste([rating('woody', 2)], lookup)
    expect(cosine(taste.vector!.accords, WOODY.accords)).toBeCloseTo(1, 12)
    expect(cosine(taste.vector!.notes, WOODY.notes)).toBeCloseTo(1, 12)
    expect(taste.vector!.dims).toEqual(WOODY.dims)
    expect(similarity(taste.vector!, WOODY).components.accords).toBeCloseTo(1, 12)
  })

  it('gives a disliked perfume negative accords and pushes its axes the other way', () => {
    const taste = buildTaste([rating('woody', 2), rating('citrus', -2)], lookup)
    expect(taste.vector!.accords.citrus).toBeLessThan(0)
    expect(taste.vector!.accords.woody).toBeGreaterThan(0)
    expect(taste.disliked.map((p) => p.name).sort()).toEqual(['citrus', 'fresh'])
    expect(taste.liked.map((p) => p.name).sort()).toEqual(['smoky', 'woody'])
    // love warm (+0.5), dislike fresh (−0.8): both pull toward warm
    expect(taste.vector!.dims![0]).toBeCloseTo((2 * 0.5 + -2 * -0.8) / 4, 12)
    expect(cosine(taste.vector!.accords, CITRUS.accords)).toBeLessThan(0)
  })

  it('scales the accord and note sums to unit length', () => {
    const taste = buildTaste([rating('woody', 2), rating('rose', 1), rating('citrus', -2)], lookup)
    expect(norm(taste.vector!.accords)).toBeCloseTo(1, 12)
    expect(norm(taste.vector!.notes)).toBeCloseTo(1, 12)
  })

  it('splits accord shares so their absolute values sum to 1', () => {
    const taste = buildTaste([rating('woody', 2), rating('citrus', -2)], lookup)
    const all = [...taste.liked, ...taste.disliked]
    expect(all.reduce((s, p) => s + Math.abs(p.share), 0)).toBeCloseTo(1, 12)
  })

  it('lets a wishlist entry pull less than a like', () => {
    const like = buildTaste([rating('woody', 2), rating('rose', 1)], lookup)
    const wish = buildTaste(tasteSignals([{ id: 'woody', score: 2 }], ['rose']), lookup)
    expect(wish.vector!.accords.floral!).toBeLessThan(like.vector!.accords.floral!)
    expect(wish.vector!.accords.floral!).toBeGreaterThan(0)
    expect(wish.ratingCount).toBe(1)
  })

  it('names the user perfumes behind an accord, strongest pull first', () => {
    const twin = vec('twin', ['woody'], { oud: 1 })
    const more = new Map([...CORPUS, ['twin', twin]])
    const taste = buildTaste(
      [rating('twin', 1), rating('woody', 2), rating('citrus', -2)],
      (id) => more.get(id),
    )
    const woody = taste.liked.find((p) => p.name === 'woody')!
    expect(woody.sources.map((s) => s.id)).toEqual(['woody', 'twin'])
    expect(woody.sources[0]).toMatchObject({ name: 'woody', brand: 'B', weight: 2 })
    expect(taste.disliked[0]!.sources.map((s) => s.id)).toEqual(['citrus'])
  })

  it(`lists at most ${MAX_ACCORD_SOURCES} sources per accord`, () => {
    const many = Array.from({ length: 6 }, (_, i) => vec(`w${i}`, ['woody'], { cedar: 1 }))
    const byId = new Map(many.map((v) => [v.perfume.id, v]))
    const taste = buildTaste(
      many.map((v) => rating(v.perfume.id, 1)),
      (id) => byId.get(id),
    )
    expect(taste.liked[0]!.sources).toHaveLength(MAX_ACCORD_SOURCES)
  })

  it('reports ids the corpus does not hold and leaves them out of the count', () => {
    const taste = buildTaste([rating('woody', 2), rating('merged-copy', 2)], lookup)
    expect(taste.missing).toEqual(['merged-copy'])
    expect(taste.ratingCount).toBe(1)
  })

  it('has no vector when equal and opposite pulls cancel', () => {
    const twin = vec('twin', WOODY.perfume.accords, WOODY.notes, null)
    const solo = vec('solo', ['woody', 'smoky'], { cedar: 2, vetiver: 1 }, null)
    const byId = new Map([twin, solo].map((v) => [v.perfume.id, v]))
    const taste = buildTaste([rating('twin', 2), rating('solo', -2)], (id) => byId.get(id))
    expect(taste.vector).toBeNull()
    expect(taste.liked).toEqual([])
    expect(taste.ratingCount).toBe(2)
  })
})

describe('tasteProfile', () => {
  const many = Array.from({ length: MIN_RATINGS }, (_, i) =>
    vec(`p${i}`, i % 2 ? ['woody'] : ['citrus'], { cedar: 1 }, [0.4, 0.1]),
  )
  const byId = new Map(many.map((v) => [v.perfume.id, v]))
  const look = (id: string) => byId.get(id)
  const ratings = many.map((v, i) => ({ id: v.perfume.id, score: i % 2 ? 2 : -2 }))

  it('holds every insight back below the minimum and says how many are left', () => {
    const profile = tasteProfile(ratings.slice(0, MIN_RATINGS - 1), [], look)
    expect(profile).toEqual({
      ratingCount: MIN_RATINGS - 1,
      needed: 1,
      missing: [],
      liked: [],
      disliked: [],
      lean: null,
      forYou: [],
    })
  })

  it('does not let wishlist entries count toward the minimum', () => {
    const profile = tasteProfile(ratings.slice(0, MIN_RATINGS - 1), ['p7'], look)
    expect(profile.needed).toBe(1)
  })

  it('shows liked and disliked accords and the lean at the minimum', () => {
    const profile = tasteProfile(ratings, [], look)
    expect(profile.needed).toBe(0)
    expect(profile.liked.map((p) => p.name)).toEqual(['woody'])
    expect(profile.disliked.map((p) => p.name)).toEqual(['citrus'])
    expect(profile.lean).toEqual({ freshWarm: 0, cleanSensual: 0 })
  })
})

/** Seeded so a failure reproduces, as in similarity.test.ts. */
function rng(seed: number): () => number {
  let x = seed >>> 0
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0
    return x / 2 ** 32
  }
}

describe('buildTaste properties (200 seeded profiles)', () => {
  const next = rng(20261210)
  const pool = ['woody', 'floral', 'citrus', 'smoky', 'sweet', 'fresh', 'powdery']
  const notePool = ['rose', 'oud', 'vanilla', 'bergamot', 'cedar', 'musk', 'iris']
  const corpus = Array.from({ length: 30 }, (_, i) =>
    vec(
      `p${i}`,
      pool.filter(() => next() < 0.4),
      Object.fromEntries(notePool.filter(() => next() < 0.4).map((n) => [n, 0.2 + next() * 2])),
      next() < 0.8 ? [next() * 2 - 1, next() * 2 - 1] : null,
    ),
  )
  const byId = new Map(corpus.map((v) => [v.perfume.id, v]))
  const look = (id: string) => byId.get(id)
  const scores = [-2, 0, 1, 2]
  const profiles = Array.from({ length: 200 }, () =>
    corpus
      .filter(() => next() < 0.3)
      .map((v) => rating(v.perfume.id, scores[Math.floor(next() * scores.length)]!)),
  )

  function expectSame(a: FeatureVector | null, b: FeatureVector | null): void {
    expect(a === null).toBe(b === null)
    if (!a || !b) return
    for (const key of new Set([...Object.keys(a.accords), ...Object.keys(b.accords)])) {
      expect(a.accords[key] ?? 0).toBeCloseTo(b.accords[key] ?? 0, 10)
    }
    for (const key of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) {
      expect(a.notes[key] ?? 0).toBeCloseTo(b.notes[key] ?? 0, 10)
    }
    expect(a.dims?.[0] ?? 0).toBeCloseTo(b.dims?.[0] ?? 0, 10)
    expect(a.dims?.[1] ?? 0).toBeCloseTo(b.dims?.[1] ?? 0, 10)
  }

  it('does not depend on the order of the ratings', () => {
    for (const signals of profiles) {
      expectSame(buildTaste(signals, look).vector, buildTaste([...signals].reverse(), look).vector)
    }
  })

  it('does not change when every weight is scaled by the same k > 0', () => {
    for (const signals of profiles) {
      const k = 0.1 + next() * 5
      const scaled = signals.map((s) => ({ ...s, weight: s.weight * k }))
      expectSame(buildTaste(signals, look).vector, buildTaste(scaled, look).vector)
    }
  })

  it('keeps every accord and note weight in [-1, 1] and the axes in range', () => {
    for (const signals of profiles) {
      const v = buildTaste(signals, look).vector
      if (!v) continue
      for (const x of [...Object.values(v.accords), ...Object.values(v.notes)]) {
        expect(Math.abs(x)).toBeLessThanOrEqual(1 + 1e-12)
      }
      for (const x of v.dims ?? []) expect(Math.abs(x)).toBeLessThanOrEqual(1 + 1e-12)
    }
  })

  it('flips every accord sign when every weight flips', () => {
    for (const signals of profiles) {
      const a = buildTaste(signals, look).vector
      const b = buildTaste(
        signals.map((s) => ({ ...s, weight: -s.weight })),
        look,
      ).vector
      if (!a || !b) continue
      for (const [key, x] of Object.entries(a.accords)) expect(b.accords[key]).toBeCloseTo(-x, 10)
    }
  })
})
