import { describe, it, expect } from 'vitest'
import {
  FAMILIES,
  FAMILY_BY_ID,
  SCENTO_FAMILY_NAMES,
  SCENTO_FAMILY_TO_PIGMENT,
  pigmentFor,
  type PigmentFamily,
} from '../src/vocab'

const PIGMENT_IDS = FAMILIES.map((f) => f.id)

describe('FAMILIES taxonomy', () => {
  it('has ten pigments with unique ids and labels', () => {
    expect(FAMILIES).toHaveLength(10)
    expect(new Set(PIGMENT_IDS).size).toBe(10)
    const labels = FAMILIES.map((f) => f.label)
    expect(new Set(labels).size).toBe(10)
  })

  it('includes the three families added in the M1 mapping review', () => {
    for (const id of ['fruity', 'leather', 'amber'] as const) {
      expect(FAMILY_BY_ID[id]).toBeDefined()
    }
  })

  it('every family keeps a beginner-first description', () => {
    for (const f of FAMILIES) {
      expect(f.description.length).toBeGreaterThan(10)
    }
  })
})

describe('Scento family mapping', () => {
  it('covers all 14 Scento families (display names)', () => {
    for (const name of SCENTO_FAMILY_NAMES) {
      expect(SCENTO_FAMILY_TO_PIGMENT[name], name).toBeDefined()
    }
  })

  it('maps every entry to a known pigment id (both name and slug keys)', () => {
    for (const [key, pigment] of Object.entries(SCENTO_FAMILY_TO_PIGMENT)) {
      expect(PIGMENT_IDS, `key "${key}" -> ${pigment}`).toContain(pigment)
    }
  })

  it('has both the display-name and the slug-id key for each family', () => {
    // 14 families × 2 keys each
    expect(Object.keys(SCENTO_FAMILY_TO_PIGMENT)).toHaveLength(28)
  })

  it('user-reviewed assignments: fruity / leather / amber / whiteflower', () => {
    expect(pigmentFor('Orchard Fruit')).toBe('fruity')
    expect(pigmentFor('Smoke & Leather')).toBe('leather')
    expect(pigmentFor('Amber & Resin')).toBe('amber')
    expect(pigmentFor('Powder Veil')).toBe('whiteflower')
    expect(pigmentFor('White Bloom')).toBe('whiteflower')
  })

  it('resolves slug ids too (the /families tree shape)', () => {
    expect(pigmentFor('wood-root')).toBe('woods')
    expect(pigmentFor('oud-court')).toBe('woods')
    expect(pigmentFor('sunlit-citrus')).toBe('citrus')
  })

  it('returns undefined for unknown, null or empty families', () => {
    expect(pigmentFor('Not A Family')).toBeUndefined()
    expect(pigmentFor(null)).toBeUndefined()
    expect(pigmentFor(undefined)).toBeUndefined()
    expect(pigmentFor('')).toBeUndefined()
  })

  it('every pigment is reachable from the Scento tree (no dead taxonomy)', () => {
    const used = new Set(Object.values(SCENTO_FAMILY_TO_PIGMENT) as PigmentFamily[])
    expect(used.size).toBe(10)
    for (const id of PIGMENT_IDS) expect(used.has(id), id).toBe(true)
  })
})
