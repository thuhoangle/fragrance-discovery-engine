import { describe, expect, it } from 'vitest'
import { axisDeltas, compareAccords, compareNotes } from '../src'

describe('compareAccords', () => {
  const a = [
    { name: 'woody', strength: 0.9 },
    { name: 'citrus', strength: 0.4 },
    { name: 'fresh', strength: 0.7 },
  ]
  const b = [
    { name: 'sweet', strength: 0.5 },
    { name: 'citrus', strength: 0.9 },
    { name: 'woody', strength: 0.3 },
    { name: 'animal', strength: 0.8 },
  ]

  it('splits shared from one-sided accords, strongest first in each list', () => {
    expect(compareAccords(a, b)).toEqual({
      shared: [
        { name: 'citrus', a: 0.4, b: 0.9 },
        { name: 'woody', a: 0.9, b: 0.3 },
      ],
      onlyA: [{ name: 'fresh', strength: 0.7 }],
      onlyB: [
        { name: 'animal', strength: 0.8 },
        { name: 'sweet', strength: 0.5 },
      ],
    })
  })

  it('handles an empty side and does not reorder the inputs', () => {
    const before = JSON.stringify(b)
    expect(compareAccords([], b).shared).toEqual([])
    expect(compareAccords([], b).onlyB).toHaveLength(4)
    expect(compareAccords(a, []).onlyA.map((x) => x.name)).toEqual(['woody', 'fresh', 'citrus'])
    expect(JSON.stringify(b)).toBe(before)
  })
})

describe('compareNotes', () => {
  it('matches provenance variants as one material and keeps both spellings', () => {
    const split = compareNotes(['Rose', 'Bergamot', 'Oud'], ['Turkish Rose', 'Vanilla', 'oud'])
    expect(split.shared).toEqual([
      { name: 'Rose', nameInB: 'Turkish Rose' },
      { name: 'Oud', nameInB: 'oud' },
    ])
    expect(split.onlyA).toEqual(['Bergamot'])
    expect(split.onlyB).toEqual(['Vanilla'])
  })

  it('does not merge different materials that share letters', () => {
    const split = compareNotes(['Rosemary', 'Pineapple'], ['Rose', 'Apple'])
    expect(split.shared).toEqual([])
  })

  it('counts a note repeated within one perfume once', () => {
    expect(compareNotes(['Oud', 'Oud'], ['Oud']).shared).toHaveLength(1)
  })
})

describe('axisDeltas', () => {
  it('reports both positions and B − A per axis', () => {
    const fresh = [{ name: 'citrus', strength: 1 }, { name: 'aquatic', strength: 1 }]
    const warm = [{ name: 'oriental', strength: 1 }, { name: 'animal', strength: 1 }]
    const deltas = axisDeltas(fresh, warm)
    expect(deltas?.map((d) => d.axis)).toEqual(['freshWarm', 'cleanSensual'])
    const fw = deltas?.[0]
    expect(fw?.a).toBeCloseTo(-0.85)
    expect(fw?.b).toBeCloseTo(0.8)
    expect(fw?.delta).toBeCloseTo(1.65)
  })

  it('is null when either perfume has no map position', () => {
    expect(axisDeltas([{ name: 'woody', strength: 1 }], [{ name: 'citrus', strength: 1 }])).toBeNull()
  })
})
