import { describe, it, expect } from 'vitest'
import { dedupeNotes, normalizeNote, rootNote } from '../src/normalize'

describe('dedupeNotes', () => {
  it('collapses a within-perfume repeat, keeping the first display form', () => {
    // real Scento data quirks: Oud for Greatness has Oud twice, For Her has Musk ×3
    expect(dedupeNotes(['Oud', 'Oud', 'Lavender'])).toEqual(['Oud', 'Lavender'])
    expect(dedupeNotes(['Musk', 'Musk', 'Musk'])).toEqual(['Musk'])
    expect(dedupeNotes(['Leather', 'Smoke', 'Leather'])).toEqual(['Leather', 'Smoke'])
  })

  it('merges a provenance variant of the same material within one perfume', () => {
    expect(dedupeNotes(['Rose', 'Turkish Rose'])).toEqual(['Rose'])
  })

  it('preserves order and does not reorder distinct notes', () => {
    expect(dedupeNotes(['Bergamot', 'Pepper', 'Amberwood'])).toEqual(['Bergamot', 'Pepper', 'Amberwood'])
  })

  it('handles empty and single-note lists', () => {
    expect(dedupeNotes([])).toEqual([])
    expect(dedupeNotes(['Vanilla'])).toEqual(['Vanilla'])
  })
})

describe('note root-matching is token-based, never substring', () => {
  it('does NOT merge scent words that merely contain another note', () => {
    // these are the real traps in the Scento corpus — substring matching would
    // wrongly collapse each pair, destroying the similarity signal
    const traps: [string, string][] = [
      ['Rosemary', 'Rose'],
      ['Pineapple', 'Apple'],
      ['Tuberose', 'Rose'],
      ['Sandalwood', 'Sand'],
      ['Grapefruit', 'Fruit'],
      ['Orange Blossom', 'Orange'],
    ]
    for (const [a, b] of traps) {
      expect(normalizeNote(a), `${a} vs ${b}`).not.toBe(normalizeNote(b))
    }
  })

  it('does merge a genuine provenance prefix', () => {
    expect(normalizeNote('Turkish Rose')).toBe('rose')
    expect(rootNote('bergamot')).toBe('bergamot')
  })
})
