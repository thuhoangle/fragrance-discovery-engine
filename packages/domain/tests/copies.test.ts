import { describe, expect, it } from 'vitest'
import { findCopies, pickCanonical, type CatalogEntry } from '../src/copies'

const notes = [
  { name: 'Bergamot', position: 'top' },
  { name: 'Birch', position: 'base' },
]

function entry(slug: string, name: string, house: string, over: Partial<CatalogEntry> = {}) {
  return { slug, name, house, notes, ...over }
}

function canonicalOf(...group: CatalogEntry[]): string {
  return pickCanonical(group).slug
}

describe('findCopies', () => {
  it('maps every copy of a portrait to one slug', () => {
    const copies = findCopies([
      entry('khamrah-dukhan-lattafa', 'Khamrah', 'Lattafa'),
      entry('khamrah-lattafa', 'Khamrah', 'Lattafa'),
      entry('khamrah-waha-lattafa', 'Khamrah', 'Lattafa'),
    ])
    expect(Object.fromEntries(copies)).toEqual({
      'khamrah-dukhan-lattafa': 'khamrah-lattafa',
      'khamrah-waha-lattafa': 'khamrah-lattafa',
    })
  })

  it('keeps a flanker that shares the name but has its own notes', () => {
    const copies = findCopies([
      entry('yara-lattafa', 'Yara', 'Lattafa'),
      entry('yara-moi-lattafa', 'Yara', 'Lattafa', {
        notes: [{ name: 'Jasmine', position: 'middle' }],
      }),
    ])
    expect(copies.size).toBe(0)
  })

  it('treats note spelling and order as the same portrait', () => {
    const copies = findCopies([
      entry('oud-wood-tom-ford', 'Oud Wood', 'Tom Ford'),
      entry('oud-wood-parfum-tom-ford', 'Oud Wood', 'Tom Ford', {
        notes: [
          { name: 'birch', position: 'base' },
          { name: 'BERGAMOT', position: 'top' },
        ],
      }),
    ])
    expect(Object.fromEntries(copies)).toEqual({ 'oud-wood-parfum-tom-ford': 'oud-wood-tom-ford' })
  })

  it('never groups entries without notes', () => {
    const copies = findCopies([
      entry('rls-test-a', 'RLS test fragrance', '', { notes: [] }),
      entry('rls-test-b', 'RLS test fragrance', '', { notes: [] }),
    ])
    expect(copies.size).toBe(0)
  })
})

describe('pickCanonical', () => {
  it('prefers the slug spelled from the name and house', () => {
    expect(
      canonicalOf(entry('aventus-cologne-creed', 'Aventus', 'Creed'), entry('aventus-creed', 'Aventus', 'Creed')),
    ).toBe('aventus-creed')
    expect(
      canonicalOf(
        entry('baccarat-rouge-540-extrait-de-parfum-maison-francis-kurkdjian', 'Baccarat Rouge 540', 'Maison Francis Kurkdjian'),
        entry('baccarat-rouge-540-maison-francis-kurkdjian', 'Baccarat Rouge 540', 'Maison Francis Kurkdjian'),
      ),
    ).toBe('baccarat-rouge-540-maison-francis-kurkdjian')
  })

  it('accepts the house anywhere in the slug', () => {
    expect(
      canonicalOf(
        entry('oud-for-grace-initio-parfums-prives', 'Oud for Greatness', 'Initio Parfums Prives'),
        entry('initio-parfums-prives-oud-for-greatness', 'Oud for Greatness', 'Initio Parfums Prives'),
        entry('oud-for-happiness-initio-parfums-prives', 'Oud for Greatness', 'Initio Parfums Prives'),
      ),
    ).toBe('initio-parfums-prives-oud-for-greatness')
  })

  it('keeps the slug of the right house when another house got the portrait', () => {
    expect(
      canonicalOf(entry('le-parfum-lalique', 'Le Parfum', 'Elie Saab'), entry('le-parfum-elie-saab', 'Le Parfum', 'Elie Saab')),
    ).toBe('le-parfum-elie-saab')
  })

  it('copes when no slug matches exactly', () => {
    expect(
      canonicalOf(
        entry('pour-homme-oud-noir-versace', 'Pour Homme', 'Versace'),
        entry('versace-pour-homme-versace', 'Pour Homme', 'Versace'),
      ),
    ).toBe('versace-pour-homme-versace')
    expect(
      canonicalOf(
        entry('love-dont-be-shy-extreme-by-kilian', "Love, Don't Be Shy", 'Kilian Paris'),
        entry('love-dont-be-shy-by-kilian', "Love, Don't Be Shy", 'Kilian Paris'),
      ),
    ).toBe('love-dont-be-shy-by-kilian')
  })

  it('does not depend on input order', () => {
    const a = entry('gypsy-water-absolu-byredo', 'Gypsy Water', 'Byredo')
    const b = entry('gypsy-water-byredo', 'Gypsy Water', 'Byredo')
    expect(canonicalOf(a, b)).toBe('gypsy-water-byredo')
    expect(canonicalOf(b, a)).toBe('gypsy-water-byredo')
  })
})
