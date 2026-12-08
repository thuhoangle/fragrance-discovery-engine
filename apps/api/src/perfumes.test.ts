import { describe, expect, it } from 'vitest'
import type { PerfumeDetail } from './corpus'
import { MAX_SLUGS, parseSlugs, summariesFor } from './perfumes'

function detail(slug: string, over: Partial<PerfumeDetail> = {}): PerfumeDetail {
  return {
    slug,
    name: slug,
    brand: 'Le Labo',
    concentration: 'EDP',
    releaseYear: 2011,
    family: 'woods',
    notes: { top: ['Cardamom'], middle: [], base: [], unspecified: [] },
    accords: [{ name: 'woody', strength: 0.9 }],
    ...over,
  }
}

describe('parseSlugs', () => {
  it('trims, drops blanks and de-duplicates in request order', () => {
    expect(parseSlugs(' b , a,,b ,c')).toEqual({ ok: true, slugs: ['b', 'a', 'c'] })
  })

  it('rejects a missing or blank list', () => {
    expect(parseSlugs(undefined)).toMatchObject({ ok: false })
    expect(parseSlugs(' , ')).toMatchObject({ ok: false })
  })

  it('accepts the cap and rejects one past it', () => {
    const at = Array.from({ length: MAX_SLUGS }, (_, i) => `p-${i}`)
    expect(parseSlugs(at.join(','))).toMatchObject({ ok: true })
    expect(parseSlugs([...at, 'one-more'].join(','))).toEqual({
      ok: false,
      error: `too many slugs: ${MAX_SLUGS + 1}, the limit is ${MAX_SLUGS}`,
    })
  })
})

describe('summariesFor', () => {
  const corpus = new Map([
    ['santal-33-le-labo', detail('santal-33-le-labo', { name: 'Santal 33' })],
    ['aventus-creed', detail('aventus-creed', { brand: 'Creed', family: null, releaseYear: null })],
  ])

  it('keeps request order and leaves notes and accords out', () => {
    const { perfumes } = summariesFor(corpus, ['aventus-creed', 'santal-33-le-labo'])
    expect(perfumes).toEqual([
      {
        slug: 'aventus-creed',
        name: 'aventus-creed',
        brand: 'Creed',
        concentration: 'EDP',
        releaseYear: null,
        family: null,
      },
      {
        slug: 'santal-33-le-labo',
        name: 'Santal 33',
        brand: 'Le Labo',
        concentration: 'EDP',
        releaseYear: 2011,
        family: 'woods',
      },
    ])
  })

  it('reports slugs the corpus does not hold as missing', () => {
    const result = summariesFor(corpus, ['merged-copy', 'santal-33-le-labo', 'nope'])
    expect(result.perfumes.map((p) => p.slug)).toEqual(['santal-33-le-labo'])
    expect(result.missing).toEqual(['merged-copy', 'nope'])
  })
})
