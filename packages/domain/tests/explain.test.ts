import { describe, expect, it } from 'vitest'
import { explainMatch, FEW_NOTES, MAX_DIFFS, MAX_SHARED_NOTES, MIN_DIM_DELTA } from '../src/explain'
import { SIM_WEIGHTS, similarity } from '../src/similarity'
import type { FeatureVector } from '../src/types'

const v = (id: string, over: Partial<FeatureVector> = {}): FeatureVector => ({
  perfume: { id, brand: 'B', name: id, notes: { top: [], middle: [], base: [] }, accords: [] },
  accords: {},
  notes: {},
  family: undefined,
  dims: null,
  completeness: 1,
  ...over,
})

const tenNotes = (prefix: string) =>
  Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`${prefix}${i}`, 1 + i / 10]))

const aventus = v('a', {
  accords: { woody: 1, fruity: 1, smoky: 1 },
  notes: { ...tenNotes('x'), pineapple: 2.1, birch: 2.4, musk: 0.9 },
  family: 'woods',
  dims: [0.2, 0.3],
})
const clone = v('b', {
  accords: { woody: 1, fruity: 1, leather: 1 },
  notes: { ...tenNotes('y'), pineapple: 2.1, birch: 2.4, ambroxan: 1.6 },
  family: 'woods',
  dims: [0.6, 0.25],
})

describe('explainMatch shares', () => {
  it('note and accord shares are exactly their components’ part of the raw score', () => {
    const { shares } = explainMatch(aventus, clone)
    const r = similarity(aventus, clone)
    expect(shares.noteShare).toBeCloseTo((SIM_WEIGHTS.notes * r.components.notes) / r.raw, 10)
    expect(shares.accordShare).toBeCloseTo((SIM_WEIGHTS.accords * r.components.accords) / r.raw, 10)
  })

  it('lists the strongest shared notes first, capped, and every shared accord', () => {
    const many = { ...clone, notes: { ...aventus.notes, ambroxan: 1 } }
    const { shares } = explainMatch(aventus, many)
    expect(shares.notes).toHaveLength(MAX_SHARED_NOTES)
    expect(shares.notes[0]?.name).toBe('birch')
    const values = shares.notes.map((s) => s.share)
    expect(values).toEqual([...values].sort((x, y) => y - x))
    expect(shares.accords).toEqual(['fruity', 'woody'])
  })

  it('attributes nothing to a component an empty side made neutral', () => {
    const noNotes = explainMatch(aventus, v('c', { accords: { woody: 1 } })).shares
    expect(noNotes.notes).toEqual([])
    expect(noNotes.noteShare).toBe(0)
    expect(noNotes.accords).toEqual(['woody'])
    expect(explainMatch(aventus, v('d')).shares).toEqual({
      notes: [],
      accords: [],
      noteShare: 0,
      accordShare: 0,
    })
  })

  it('a perfume against itself owns all of the notes + accords part', () => {
    const e = explainMatch(aventus, { ...aventus, perfume: { ...aventus.perfume, id: 'a2' } })
    expect(e.shares.noteShare + e.shares.accordShare).toBeCloseTo(
      SIM_WEIGHTS.notes + SIM_WEIGHTS.accords,
      10,
    )
    expect(e.differs).toEqual({ dims: [], adds: [], lacks: [] })
  })
})

describe('explainMatch differs', () => {
  it('reports axis moves at or above the threshold with a direction word', () => {
    const e = explainMatch(aventus, clone)
    expect(e.differs.dims).toHaveLength(1)
    expect(e.differs.dims[0]).toMatchObject({ axis: 'freshWarm', label: 'warmer' })
    expect(e.differs.dims[0]?.delta).toBeCloseTo(0.4)
  })

  it('drops axis moves below the threshold and skips unknown dims', () => {
    const near = { ...clone, dims: [0.2 + MIN_DIM_DELTA / 2, 0.3] as [number, number] }
    expect(explainMatch(aventus, near).differs.dims).toEqual([])
    expect(explainMatch(aventus, { ...clone, dims: null }).differs.dims).toEqual([])
  })

  it('names accords before notes, and rarer notes before common ones', () => {
    const e = explainMatch(aventus, clone)
    expect(e.differs.adds[0]).toEqual({ kind: 'accord', name: 'leather' })
    expect(e.differs.adds[1]).toEqual({ kind: 'note', name: 'y9' })
    expect(e.differs.lacks[0]).toEqual({ kind: 'accord', name: 'smoky' })
    expect(e.differs.lacks.length).toBeLessThanOrEqual(MAX_DIFFS)
  })
})

describe('explainMatch symmetry', () => {
  it('swapping the arguments keeps shares, negates deltas and swaps adds/lacks', () => {
    const ab = explainMatch(aventus, clone)
    const ba = explainMatch(clone, aventus)
    const fixed = (e: typeof ab) => ({
      ...e.shares,
      notes: e.shares.notes.map((n) => [n.name, n.share.toFixed(12)]),
      noteShare: e.shares.noteShare.toFixed(12),
      accordShare: e.shares.accordShare.toFixed(12),
    })
    expect(fixed(ba)).toEqual(fixed(ab))
    expect(ba.differs.dims.map((d) => d.delta)).toEqual(ab.differs.dims.map((d) => -d.delta))
    expect(ba.differs.dims[0]?.label).toBe('fresher')
    expect(ba.differs.adds).toEqual(ab.differs.lacks)
    expect(ba.differs.lacks).toEqual(ab.differs.adds)
  })
})

describe('explainMatch data notes', () => {
  it('says nothing for two well-described perfumes', () => {
    expect(explainMatch(aventus, clone).dataNotes).toEqual([])
  })

  it('flags thin note lists and missing accords per side', () => {
    const thin = v('t', { notes: { rose: 1, oud: 1 }, completeness: 0.6 })
    expect(explainMatch(aventus, thin).dataNotes).toEqual([
      { side: 'candidate', reason: 'few-notes', noteCount: 2 },
      { side: 'candidate', reason: 'no-accords', noteCount: 2 },
    ])
    expect(explainMatch(v('e'), aventus).dataNotes).toEqual([
      { side: 'base', reason: 'no-notes', noteCount: 0 },
      { side: 'base', reason: 'no-accords', noteCount: 0 },
    ])
  })

  it(`treats ${FEW_NOTES} notes as enough`, () => {
    const notes = Object.fromEntries(Array.from({ length: FEW_NOTES }, (_, i) => [`n${i}`, 1]))
    expect(explainMatch(aventus, v('f', { notes, accords: { woody: 1 } })).dataNotes).toEqual([])
  })
})
