import { describe, it, expect } from 'vitest'
import { NOTE_ACCORD_MAP, accordsForNotes, accordStrengths } from '../src/accords'
import { normalizeNote } from '../src/normalize'

describe('NOTE_ACCORD_MAP', () => {
  it('keys are canonical (normalizeNote(k) === k)', () => {
    for (const key of Object.keys(NOTE_ACCORD_MAP)) {
      expect(normalizeNote(key), `key "${key}" is not canonical`).toBe(key)
    }
  })

  it('weights stay within (0, 1]', () => {
    for (const [key, entries] of Object.entries(NOTE_ACCORD_MAP)) {
      for (const { accord, weight } of entries) {
        expect(weight, `${key}->${accord}`).toBeGreaterThan(0)
        expect(weight, `${key}->${accord}`).toBeLessThanOrEqual(1)
      }
    }
  })

  it('covers the corpus workhorses', () => {
    for (const n of ['vanilla', 'bergamot', 'rose', 'sandalwood', 'patchouli', 'musk', 'lavender', 'tonka bean', 'oud']) {
      expect(NOTE_ACCORD_MAP[n], n).toBeDefined()
    }
  })
})

describe('accordsForNotes', () => {
  it('derives gourmand + sweet from vanilla', () => {
    expect(accordsForNotes(['Vanilla'])).toEqual(['gourmand', 'sweet'])
  })

  it('handles display-form names via normalization', () => {
    expect(accordsForNotes(['Turkish Rose'])).toEqual(['floral', 'powdery'])
  })

  it('dedupes accords across notes and repeats', () => {
    // vanilla + tonka bean both hit sweet/gourmand; repeat of vanilla is ignored
    expect(accordsForNotes(['Vanilla', 'Tonka Bean', 'Vanilla'])).toEqual(['gourmand', 'sweet'])
  })

  it('keeps cite-safe distinctness between similar words', () => {
    // Rosemary is NOT a rose: green/fresh, no floral
    expect(accordsForNotes(['Rosemary'])).not.toContain('floral')
    expect(accordsForNotes(['Rose'])).toContain('floral')
  })

  it('returns [] for unknown note names', () => {
    expect(accordsForNotes(['Something Entirely Made Up'])).toEqual([])
    expect(accordsForNotes([])).toEqual([])
  })

  it('families can be derived from the mapped accords', () => {
    // lavender -> fougere feed the engine's FAMILY_BY_ACCORD
    expect(accordsForNotes(['Lavender'])).toContain('fougere')
    expect(accordsForNotes(['Oud'])).toContain('woody')
  })
})

describe('accordStrengths', () => {
  it('returns max weight per accord, first-seen order', () => {
    expect(accordStrengths(['Vanilla', 'Bergamot'])).toEqual([
      { accord: 'gourmand', strength: 0.85 },
      { accord: 'sweet', strength: 0.9 },
      { accord: 'citrus', strength: 0.9 },
      { accord: 'fresh', strength: 0.3 },
    ])
  })

  it('many notes hitting the same accord keep the strongest weight', () => {
    // rose (0.2 powdery) + heliotrope (0.7 powdery) + iris (0.7 powdery) -> 0.7
    const s = accordStrengths(['Rose', 'Heliotrope', 'Iris']).find((a) => a.accord === 'powdery')
    expect(s?.strength).toBe(0.7)
  })

  it('unknown notes contribute nothing', () => {
    expect(accordStrengths(['Something Entirely Made Up'])).toEqual([])
  })
})
