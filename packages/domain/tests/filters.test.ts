import { describe, expect, it } from 'vitest'
import { facetsOf, filterPredicate, isEmptyFilter } from '../src/filters'
import { buildFeatures } from '../src/features'
import { rankSimilar } from '../src/rank'
import type { FeatureVector, Perfume } from '../src/types'

const perfume = (id: string, over: Partial<Perfume> = {}): Perfume => ({
  id,
  brand: 'B',
  name: id,
  notes: { top: [], middle: [], base: [] },
  accords: [],
  ...over,
})

const corpus: Perfume[] = [
  perfume('base', { notes: { top: [], middle: ['birch'], base: ['vanilla'] }, accords: ['woody', 'smoky'], concentration: 'EDP' }),
  perfume('woody-edp', { notes: { top: [], middle: ['birch'], base: ['vanilla'] }, accords: ['woody', 'smoky'], concentration: 'EDP' }),
  perfume('woody-edt', { notes: { top: [], middle: ['cedar'], base: ['vanilla'] }, accords: ['woody'], concentration: 'EDT' }),
  perfume('citrus', { notes: { top: ['lemon'], middle: [], base: [] }, accords: ['citrus'] }),
]
const dataset = buildFeatures(corpus)
const families: Record<string, string> = { base: 'woods', 'woody-edp': 'woods', 'woody-edt': 'woods', citrus: 'citrus' }
for (const v of dataset.vectors) v.family = families[v.perfume.id]

const ids = (keep: (v: FeatureVector) => boolean) =>
  rankSimilar('base', corpus, undefined, dataset, keep).map((r) => r.perfume.id)

describe('filterPredicate', () => {
  it('keeps everything for an empty filter', () => {
    expect(isEmptyFilter({})).toBe(true)
    expect(ids(filterPredicate({}))).toHaveLength(3)
  })

  it('narrows by family, accord, note and concentration', () => {
    expect(ids(filterPredicate({ family: 'citrus' }))).toEqual(['citrus'])
    expect(ids(filterPredicate({ accord: 'smoky' }))).toEqual(['woody-edp'])
    expect(ids(filterPredicate({ note: 'cedar' }))).toEqual(['woody-edt'])
    expect(ids(filterPredicate({ concentration: 'edt' }))).toEqual(['woody-edt'])
  })

  it('ANDs the set fields and matches a note on its canonical key', () => {
    expect(ids(filterPredicate({ family: 'woods', note: '  Vanilla ' }))).toEqual([
      'woody-edp',
      'woody-edt',
    ])
    expect(ids(filterPredicate({ family: 'citrus', note: 'vanilla' }))).toEqual([])
  })

  it('reranks the filtered set by similarity and never returns the base', () => {
    const rows = rankSimilar('base', corpus, undefined, dataset, filterPredicate({ family: 'woods' }))
    expect(rows.map((r) => r.perfume.id)).toEqual(['woody-edp', 'woody-edt'])
    expect(rows[0]!.result.score).toBeGreaterThan(rows[1]!.result.score)
  })

  it('a perfume with no concentration never matches a concentration filter', () => {
    expect(ids(filterPredicate({ concentration: 'EDP', family: 'citrus' }))).toEqual([])
  })
})

describe('facetsOf', () => {
  it('counts each value, most common first, skipping missing families and concentrations', () => {
    const facets = facetsOf(dataset.vectors)
    expect(facets.families).toEqual([
      { value: 'woods', count: 3 },
      { value: 'citrus', count: 1 },
    ])
    expect(facets.accords[0]).toEqual({ value: 'woody', count: 3 })
    expect(facets.concentrations).toEqual([
      { value: 'EDP', count: 2 },
      { value: 'EDT', count: 1 },
    ])
    expect(facets.notes.find((n) => n.value === 'vanilla')).toEqual({ value: 'vanilla', count: 3 })
  })
})
