import { describe, expect, it } from 'vitest'
import type { PerfumeSummaryApi } from './api'
import { MAP_PLACEMENTS, placeDots } from './map-dots'
import { listStatus, toPerfumeCards, type PerfumeCard } from './perfume-list'

const summary = (over: Partial<PerfumeSummaryApi> = {}): PerfumeSummaryApi => ({
  slug: 'santal-33-le-labo',
  name: 'Santal 33',
  brand: 'Le Labo',
  concentration: 'EDP',
  releaseYear: 2011,
  family: 'woods',
  ...over,
})

describe('toPerfumeCards', () => {
  it('builds the byline and keeps a known pigment', () => {
    expect(toPerfumeCards([summary()])).toEqual([
      {
        slug: 'santal-33-le-labo',
        name: 'Santal 33',
        brand: 'Le Labo',
        byline: 'Le Labo · EDP · 2011',
        family: 'woods',
      },
    ])
  })

  it('skips missing byline parts and nulls an unknown family', () => {
    const [card] = toPerfumeCards([summary({ concentration: null, releaseYear: null, family: 'nope' })])
    expect(card?.byline).toBe('Le Labo')
    expect(card?.family).toBeNull()
  })
})

describe('listStatus', () => {
  const base = { authLoading: false, signedIn: true, isPending: false, isError: false, count: 3 }

  it('waits on the session before anything else', () => {
    expect(listStatus({ ...base, authLoading: true, isError: true })).toBe('checking-session')
  })

  it('asks for sign-in when there is no session, even though the query is idle-pending', () => {
    expect(listStatus({ ...base, signedIn: false, isPending: true, count: 0 })).toBe('signed-out')
  })

  it('stays ready when a refetch fails but the last data is still there', () => {
    expect(listStatus({ ...base, isError: true })).toBe('ready')
  })

  it('reports error over pending, then loading, empty and ready', () => {
    expect(listStatus({ ...base, isError: true, isPending: true, count: 0 })).toBe('error')
    expect(listStatus({ ...base, isPending: true, count: 0 })).toBe('loading')
    expect(listStatus({ ...base, count: 0 })).toBe('empty')
    expect(listStatus(base)).toBe('ready')
  })
})

describe('placeDots', () => {
  const card = (slug: string, family: PerfumeCard['family']): PerfumeCard => ({
    slug,
    name: slug.toUpperCase(),
    brand: 'b',
    byline: 'b',
    family,
  })

  it('keeps placement order and positions, and drops slugs the corpus did not return', () => {
    const placements = [
      { slug: 'a', x: 10, y: 20 },
      { slug: 'gone', x: 50, y: 50 },
      { slug: 'b', x: 30, y: 40 },
    ]
    expect(placeDots(placements, [card('b', null), card('a', 'woods')])).toEqual([
      { slug: 'a', name: 'A', family: 'woods', x: 10, y: 20 },
      { slug: 'b', name: 'B', family: null, x: 30, y: 40 },
    ])
  })

  it('has unique slugs and on-map positions in the placeholder table', () => {
    const slugs = MAP_PLACEMENTS.map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const { x, y } of MAP_PLACEMENTS) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(100)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(100)
    }
  })
})
