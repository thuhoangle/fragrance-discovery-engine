import { describe, expect, it } from 'vitest'
import type { Corpus, PerfumeDetail } from './corpus'
import { buildMap, mapFor } from './map'

function detail(slug: string, accords: PerfumeDetail['accords']): PerfumeDetail {
  return {
    slug,
    name: `${slug} name`,
    brand: 'House',
    concentration: null,
    releaseYear: null,
    family: 'citrus',
    notes: { top: [], middle: [], base: [], unspecified: [] },
    accords,
  }
}

const citrus = detail('citrus-one', [
  { name: 'citrus', strength: 0.9 },
  { name: 'fresh', strength: 0.3 },
])
const amber = detail('amber-one', [
  { name: 'oriental', strength: 0.95 },
  { name: 'animal', strength: 0.5 },
])
const woodOnly = detail('wood-only', [{ name: 'woody', strength: 1 }])

describe('buildMap', () => {
  it('places perfumes with both axes, rounded to 3 decimals, and counts the rest', () => {
    const map = buildMap([citrus, woodOnly, amber])
    expect(map.unplaced).toBe(1)
    expect(map.points.map((p) => p.slug)).toEqual(['citrus-one', 'amber-one'])
    const [first] = map.points
    expect(first).toEqual({
      slug: 'citrus-one',
      name: 'citrus-one name',
      brand: 'House',
      family: 'citrus',
      freshWarm: -0.85,
      cleanSensual: -0.3,
    })
  })

  it('reports each axis extent over the placed points', () => {
    const map = buildMap([citrus, amber])
    expect(map.extent.freshWarm[0]).toBeLessThan(map.extent.freshWarm[1])
    expect(map.extent.freshWarm).toEqual([-0.85, 0.8])
  })

  it('fails loudly when nothing can be placed', () => {
    expect(() => buildMap([woodOnly])).toThrow(/no perfume/)
  })
})

describe('mapFor', () => {
  it('builds once per corpus', () => {
    const corpus = { detailBySlug: new Map([[citrus.slug, citrus]]) } as unknown as Corpus
    expect(mapFor(corpus)).toBe(mapFor(corpus))
  })
})
