import { describe, expect, it } from 'vitest'
import type { MapApi } from './api'
import { MAP_INSET, placePoints, wardrobeMarks } from './scent-map'
import type { WardrobeItem } from './wardrobe'

const point = (slug: string, freshWarm: number, cleanSensual: number) => ({
  slug,
  name: slug,
  brand: 'House',
  family: 'woods',
  freshWarm,
  cleanSensual,
})

const map: MapApi = {
  points: [point('fresh-soapy', -0.5, -0.4), point('warm-skin', 0.5, 0.4), point('middle', 0, 0)],
  extent: { freshWarm: [-0.5, 0.5], cleanSensual: [-0.4, 0.4] },
  unplaced: 0,
}
const size = { width: 400, height: 200 }

describe('placePoints', () => {
  it('puts soapy left, skin-like right, warm at the top and bright at the bottom', () => {
    const [fresh, warm] = placePoints(map, new Map(), size)
    expect(fresh).toMatchObject({ slug: 'fresh-soapy', x: MAP_INSET, y: size.height - MAP_INSET })
    expect(warm).toMatchObject({ slug: 'warm-skin', x: size.width - MAP_INSET, y: MAP_INSET })
  })

  it('puts the middle of the extent in the middle of the frame', () => {
    const middle = placePoints(map, new Map(), size).find((p) => p.slug === 'middle')
    expect(middle).toMatchObject({ x: size.width / 2, y: size.height / 2 })
  })

  it('paints marked perfumes last, keeping corpus order otherwise', () => {
    const placed = placePoints(map, new Map([['fresh-soapy', 'have']]), size)
    expect(placed.map((p) => [p.slug, p.mark])).toEqual([
      ['warm-skin', null],
      ['middle', null],
      ['fresh-soapy', 'have'],
    ])
  })

  it('maps an unknown family to null and survives a one-value extent', () => {
    const flat: MapApi = {
      points: [{ ...point('only', 0.1, 0.1), family: 'not-a-family' }],
      extent: { freshWarm: [0.1, 0.1], cleanSensual: [0.1, 0.1] },
      unplaced: 0,
    }
    const [only] = placePoints(flat, new Map(), size)
    expect(only?.family).toBeNull()
    expect(only?.x).toBe(size.width / 2)
    expect(only?.y).toBe(size.height / 2)
  })
})

describe('wardrobeMarks', () => {
  const item = (slug: string, status: WardrobeItem['status']): WardrobeItem => ({
    id: slug,
    status,
    slug,
    name: slug,
    brand: 'House',
    family: null,
  })

  it('rings owned, sample and decant as yours, dashes the wishlist, skips tried and sold', () => {
    const marks = wardrobeMarks([
      item('a', 'owned'),
      item('b', 'sample'),
      item('c', 'decant'),
      item('d', 'wishlist'),
      item('e', 'tried'),
      item('f', 'sold'),
    ])
    expect([...marks]).toEqual([
      ['a', 'have'],
      ['b', 'have'],
      ['c', 'have'],
      ['d', 'want'],
    ])
  })
})
