import { describe, expect, it } from 'vitest'
import { deltaWords, foldForSearch, pickMatches } from './compare'

const fw = (delta: number) => ({ axis: 'freshWarm' as const, a: 0, b: delta, delta })
const cs = (delta: number) => ({ axis: 'cleanSensual' as const, a: 0, b: delta, delta })

describe('deltaWords', () => {
  it('says level for a small gap, a little for a middling one, much for a large one', () => {
    expect(deltaWords(fw(0.05), 'B')).toBe('about level on bright ↔ warm')
    expect(deltaWords(fw(-0.05), 'B')).toBe('about level on bright ↔ warm')
    expect(deltaWords(fw(0.08), 'B')).toBe('B is a little warmer')
    expect(deltaWords(fw(0.25), 'B')).toBe('B is much warmer')
  })

  it('names the direction on each axis', () => {
    expect(deltaWords(fw(-0.3), 'B')).toBe('B is much brighter')
    expect(deltaWords(cs(0.2), 'B')).toBe('B is a little more skin-like')
    expect(deltaWords(cs(-0.2), 'B')).toBe('B is a little soapier')
  })
})

const candidates = (...names: string[]) => names.map((name) => ({ name, key: foldForSearch(name) }))

describe('pickMatches', () => {
  it('ignores case, accents and surrounding space', () => {
    const list = candidates("Terre d'Hermès", 'Chloé Eau de Parfum', 'Santal 33')
    expect(pickMatches(list, ' hermes ').map((c) => c.name)).toEqual(["Terre d'Hermès"])
    expect(pickMatches(list, 'CHLOE').map((c) => c.name)).toEqual(['Chloé Eau de Parfum'])
    expect(pickMatches(list, 'tam dao')).toEqual([])
  })

  it('returns nothing for a blank query', () => {
    expect(pickMatches(candidates('Santal 33'), '  ')).toEqual([])
  })

  it('stops at the limit, keeping list order', () => {
    const list = candidates('Rose 1', 'Rose 2', 'Rose 3')
    expect(pickMatches(list, 'rose', 2).map((c) => c.name)).toEqual(['Rose 1', 'Rose 2'])
  })
})
