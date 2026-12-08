import { describe, it, expect } from 'vitest'
import { AXIS_LOADINGS, axisValue, mapPosition, valueExtent } from '../src'

describe('axisValue', () => {
  it('is the strength-weighted mean of the loaded accords', () => {
    const value = axisValue(
      [
        { name: 'citrus', strength: 0.9 },
        { name: 'gourmand', strength: 0.3 },
      ],
      'freshWarm',
    )
    expect(value).toBeCloseTo((0.9 * -0.9 + 0.3 * 0.8) / 1.2)
  })

  it('ignores accords without a loading on the axis', () => {
    expect(axisValue([{ name: 'woody', strength: 1 }, { name: 'citrus', strength: 0.2 }], 'freshWarm'))
      .toBeCloseTo(-0.9)
  })

  it('counts an unknown strength as 0.5', () => {
    const value = axisValue(
      [
        { name: 'citrus', strength: null },
        { name: 'gourmand', strength: 0.5 },
      ],
      'freshWarm',
    )
    expect(value).toBeCloseTo((-0.9 + 0.8) / 2)
  })

  it('is null when no accord loads, or every loaded accord has strength 0', () => {
    expect(axisValue([], 'freshWarm')).toBeNull()
    expect(axisValue([{ name: 'woody', strength: 1 }], 'freshWarm')).toBeNull()
    expect(axisValue([{ name: 'citrus', strength: 0 }], 'freshWarm')).toBeNull()
  })

  it('stays within [-1, 1] for any loading', () => {
    for (const axis of ['freshWarm', 'cleanSensual'] as const) {
      for (const [name, loading] of Object.entries(AXIS_LOADINGS[axis])) {
        expect(Math.abs(loading)).toBeLessThanOrEqual(1)
        expect(axisValue([{ name, strength: 1 }], axis)).toBe(loading)
      }
    }
  })
})

describe('mapPosition', () => {
  it('places a citrus-aquatic scent fresh and soapy, an amber-animal one warm and skin-like', () => {
    const fresh = mapPosition([
      { name: 'citrus', strength: 0.9 },
      { name: 'aquatic', strength: 0.7 },
    ])
    const warm = mapPosition([
      { name: 'oriental', strength: 0.9 },
      { name: 'animal', strength: 0.8 },
    ])
    expect(fresh?.freshWarm).toBeLessThan(-0.5)
    expect(fresh?.cleanSensual).toBeLessThan(-0.3)
    expect(warm?.freshWarm).toBeGreaterThan(0.5)
    expect(warm?.cleanSensual).toBeGreaterThan(0.5)
  })

  it('keeps the axes apart: a warm resinous scent is not pushed to the skin side', () => {
    const position = mapPosition([
      { name: 'oriental', strength: 0.9 },
      { name: 'resinous', strength: 0.8 },
      { name: 'powdery', strength: 0.5 },
    ])
    expect(position?.freshWarm).toBeGreaterThan(0.5)
    expect(position?.cleanSensual).toBeLessThan(0)
  })

  it('is null when one axis has nothing to go on', () => {
    // resinous loads freshWarm only
    expect(mapPosition([{ name: 'resinous', strength: 1 }])).toBeNull()
  })
})

describe('valueExtent', () => {
  it('returns the smallest and largest value', () => {
    expect(valueExtent([0.2, -0.7, 0.5, 0])).toEqual([-0.7, 0.5])
  })

  it('handles one value and rejects none', () => {
    expect(valueExtent([0.4])).toEqual([0.4, 0.4])
    expect(() => valueExtent([])).toThrow(/at least one value/)
  })
})
