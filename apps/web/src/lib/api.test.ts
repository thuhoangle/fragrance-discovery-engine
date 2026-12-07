import { describe, it, expect } from 'vitest'
import { webFamily, toPyramid, toSimilarRows, whyForTopMatch } from './api'
import type { SimilarApiRow } from './api'

const row = (over: Partial<SimilarApiRow>): SimilarApiRow => ({
  slug: 'santal-33-le-labo',
  name: 'Santal 33',
  brand: 'Le Labo',
  concentration: 'EDP',
  releaseYear: 2011,
  family: 'woods',
  score: 0.82,
  raw: 0.82,
  penalty: 0,
  components: { accords: 0.9, notes: 0.8, family: 0.7, dims: 0.9 },
  why: ['woody', 'sandalwood'],
  ...over,
})

describe('webFamily — domain pigment → web wheel colour', () => {
  it('keeps the seven pigments the web palette has', () => {
    for (const id of ['citrus', 'fresh', 'whiteflower', 'spices', 'woods', 'gourmand', 'animalic']) {
      expect(webFamily(id)).toBe(id)
    }
  })
  it('borrows the nearest hue for fruity, leather and amber', () => {
    expect(webFamily('fruity')).toBe('citrus')
    expect(webFamily('leather')).toBe('spices')
    expect(webFamily('amber')).toBe('gourmand')
  })
  it('defaults missing / unknown families to woods', () => {
    expect(webFamily(undefined)).toBe('woods')
    expect(webFamily(null)).toBe('woods')
    expect(webFamily('mystery')).toBe('woods')
  })
})

describe('toSimilarRows — API neighbour → panel row', () => {
  it('projects raw score to a 0–100 bar and a closeness bucket', () => {
    const rows = toSimilarRows([
      row({ raw: 0.82 }),
      row({ slug: 'oud-wood-tom-ford', name: 'Oud Wood', raw: 0.5 }),
      row({ slug: 'encre-noire-lalique', name: 'Encre Noire', raw: 0.22 }),
    ])
    expect(rows).toMatchObject([
      { slug: 'santal-33-le-labo', closeness: 'very close', score: 82 },
      { slug: 'oud-wood-tom-ford', closeness: 'close', score: 50 },
      { slug: 'encre-noire-lalique', closeness: 'related', score: 22 },
    ])
  })
  it('carries the mapped wheel family so the dot keeps its colour', () => {
    expect(toSimilarRows([row({})])[0]?.family).toBe('woods')
    expect(toSimilarRows([row({ family: 'amber' })])[0]?.family).toBe('gourmand')
  })
  it('caps the bar at 100', () => {
    expect(toSimilarRows([row({ raw: 1 })])[0]?.score).toBe(100)
    expect(toSimilarRows([row({ raw: 1.2 })])[0]?.score).toBe(100)
  })
})

describe('whyForTopMatch — why chips', () => {
  it('uses the top neighbour’s shared traits', () => {
    expect(whyForTopMatch([row({ why: ['woody', 'smoky'] })])).toEqual(['woody', 'smoky'])
  })
  it('falls back to a friendly line when the engine returns none', () => {
    expect(whyForTopMatch([row({ why: [] })])).toEqual(['ranked by the domain engine'])
  })
  it('returns empty for no neighbours', () => {
    expect(whyForTopMatch([])).toEqual([])
  })
})

describe('toPyramid — DB notes → pyramid tiers', () => {
  it('leads each layer with its first note and moves the rest to "more"', () => {
    const { tiers, more } = toPyramid({
      top: ['Bergamot', 'Lemon'],
      middle: ['Pineapple'],
      base: ['Birch', 'Musk'],
      unspecified: [],
    })
    expect(tiers).toEqual([
      { pos: 'first 15 min', name: 'Bergamot', tone: 1 },
      { pos: 'a few hours', name: 'Pineapple', tone: 2 },
      { pos: 'until it fades', name: 'Birch', tone: 3 },
    ])
    expect(more).toEqual(['Lemon', 'Musk'])
  })
  it('shows no tiers for a flat note list', () => {
    const { tiers, more } = toPyramid({ top: [], middle: [], base: [], unspecified: ['Oud', 'Rose'] })
    expect(tiers).toEqual([])
    expect(more).toEqual(['Oud', 'Rose'])
  })
})
