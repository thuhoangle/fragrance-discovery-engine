import { describe, expect, it } from 'vitest'
import {
  buildNameIndex,
  coverage,
  dice,
  nameWords,
  searchNames,
  trigrams,
  type NameEntry,
} from '../src/search'

const entry = (slug: string, brand: string, name: string, family: string | null = null): NameEntry => ({
  slug,
  brand,
  name,
  family,
})

const index = buildNameIndex([
  entry('aventus-creed', 'Creed', 'Aventus', 'fruity'),
  entry('aventus-for-her-creed', 'Creed', 'Aventus for Her', 'fruity'),
  entry('bois-du-portugal-creed', 'Creed', 'Bois du Portugal', 'woods'),
  entry('viking-creed', 'Creed', 'Viking', 'spices'),
  entry('eau-duelle-diptyque', 'Diptyque', 'Eau Duelle', 'amber'),
  entry('sycomore-chanel', 'Chanel', 'Sycomore', 'woods'),
  entry('neroli-portofino-tom-ford', 'Tom Ford', 'Néroli Portofino', 'citrus'),
  entry('colonia-acqua-di-parma', 'Acqua di Parma', 'Colonia', 'citrus'),
  entry('colonia-pura-acqua-di-parma', 'Acqua di Parma', 'Colonia Pura', 'citrus'),
])

const slugs = (query: string, options?: Parameters<typeof searchNames>[2]) =>
  searchNames(index, query, options).matches.map((m) => m.slug)

describe('trigram helpers', () => {
  it('folds accents, case and punctuation and drops noise words', () => {
    expect(nameWords('Néroli Portofino — by TOM FORD!')).toEqual(['neroli', 'portofino', 'tom', 'ford'])
  })

  it('gives short words trigrams through padding', () => {
    expect(trigrams(['oud'])).toEqual(new Set(['  o', ' ou', 'oud', 'ud ']))
  })

  it('scores empty sets as zero instead of dividing by zero', () => {
    expect(coverage(new Set(), new Set(['abc']))).toBe(0)
    expect(dice(new Set(), new Set())).toBe(0)
  })
})

describe('searchNames', () => {
  it('finds a perfume through a typo', () => {
    expect(slugs('sycomor')[0]).toBe('sycomore-chanel')
  })

  it('finds a perfume without its accents', () => {
    expect(slugs('neroli portofino')[0]).toBe('neroli-portofino-tom-ford')
  })

  it('puts the exact name above a longer name that contains it', () => {
    expect(slugs('creed aventus').slice(0, 2)).toEqual(['aventus-creed', 'aventus-for-her-creed'])
    expect(slugs('colonia')[0]).toBe('colonia-acqua-di-parma')
  })

  it('lists every perfume of a brand for a brand-only query, without claiming confidence', () => {
    const result = searchNames(index, 'creed')
    expect(result.matches.slice(0, 4).map((m) => m.slug).sort()).toEqual([
      'aventus-creed',
      'aventus-for-her-creed',
      'bois-du-portugal-creed',
      'viking-creed',
    ])
    expect(result.confident).toBe(false)
  })

  it('is confident when one perfume clearly wins', () => {
    expect(searchNames(index, 'eau duelle')).toMatchObject({
      confident: true,
      matches: [{ slug: 'eau-duelle-diptyque' }],
    })
  })

  it('returns nothing for noise, an empty query or text with no Latin letters', () => {
    expect(slugs('xqzvw')).toEqual([])
    expect(slugs('   ')).toEqual([])
    expect(slugs('香水')).toEqual([])
    expect(searchNames(index, '').confident).toBe(false)
  })

  it('lists a whole family in brand and name order when the query is empty', () => {
    expect(slugs('', { family: 'citrus' })).toEqual([
      'colonia-acqua-di-parma',
      'colonia-pura-acqua-di-parma',
      'neroli-portofino-tom-ford',
    ])
  })

  it('does not list a family for a query that is only noise words', () => {
    expect(slugs('the', { family: 'citrus' })).toEqual([])
  })

  it('searches only inside the family when both are given', () => {
    expect(slugs('creed', { family: 'woods' })).toEqual(['bois-du-portugal-creed'])
  })

  it('caps the result count', () => {
    const capped = searchNames(index, 'creed', { limit: 2 })
    expect(capped.matches).toHaveLength(2)
    expect(capped.total).toBeGreaterThanOrEqual(4)
  })

  it('keeps scores within 0 and 1', () => {
    for (const match of searchNames(index, 'aventus').matches) {
      expect(match.score).toBeGreaterThan(0)
      expect(match.score).toBeLessThanOrEqual(1)
    }
  })
})
