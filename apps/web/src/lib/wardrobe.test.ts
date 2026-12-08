import { describe, expect, it } from 'vitest'
import { pigmentFromLabel, toWardrobeItems, type WardrobeRow } from './wardrobe'

const row = (over: Partial<WardrobeRow> = {}): WardrobeRow => ({
  id: 'item-1',
  status: 'owned',
  created_at: '2026-12-08T10:00:00Z',
  fragrances: {
    slug: 'santal-33-le-labo',
    name: 'Santal 33',
    brands: { name: 'Le Labo' },
    families: { name: 'Woods' },
  },
  ...over,
})

describe('pigmentFromLabel', () => {
  it('maps a DB family label to its pigment id', () => {
    expect(pigmentFromLabel('Woods')).toBe('woods')
    expect(pigmentFromLabel('Fresh & Green')).toBe('fresh')
  })

  it('returns null for a pigment id, an unknown label or no label', () => {
    expect(pigmentFromLabel('woods')).toBeNull()
    expect(pigmentFromLabel('Chypre')).toBeNull()
    expect(pigmentFromLabel(null)).toBeNull()
    expect(pigmentFromLabel('')).toBeNull()
  })
})

describe('toWardrobeItems', () => {
  it('flattens the embedded perfume, brand and family', () => {
    expect(toWardrobeItems([row()])).toEqual([
      {
        id: 'item-1',
        status: 'owned',
        slug: 'santal-33-le-labo',
        name: 'Santal 33',
        brand: 'Le Labo',
        family: 'woods',
      },
    ])
  })

  it('keeps a perfume with no brand or family', () => {
    const [item] = toWardrobeItems([
      row({ fragrances: { slug: 'x', name: 'X', brands: null, families: null } }),
    ])
    expect(item).toMatchObject({ brand: '', family: null })
  })

  it('drops a row whose perfume did not come back and keeps the order', () => {
    const items = toWardrobeItems([
      row({ id: 'a' }),
      row({ id: 'gone', fragrances: null }),
      row({ id: 'b', status: 'wishlist' }),
    ])
    expect(items.map((i) => [i.id, i.status])).toEqual([
      ['a', 'owned'],
      ['b', 'wishlist'],
    ])
  })

  it('returns an empty list for no rows', () => {
    expect(toWardrobeItems([])).toEqual([])
  })
})
