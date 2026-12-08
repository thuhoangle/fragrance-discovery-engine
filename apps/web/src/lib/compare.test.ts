import { describe, expect, it } from 'vitest'
import { deltaWords, matchesQuery } from './compare'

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

describe('matchesQuery', () => {
  it('ignores case, accents and surrounding space', () => {
    expect(matchesQuery("Terre d'Hermès", ' hermes ')).toBe(true)
    expect(matchesQuery('Chloé Eau de Parfum', 'CHLOE')).toBe(true)
    expect(matchesQuery('Santal 33', 'tam dao')).toBe(false)
  })

  it('matches everything for an empty query', () => {
    expect(matchesQuery('Santal 33', '  ')).toBe(true)
  })
})
