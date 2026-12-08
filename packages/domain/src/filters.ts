// Corpus filters: narrow the candidates, then similarity reranks what is left.
// Pure predicates over feature vectors, so the API, scripts and tests share them.

import { normalizeNote } from './normalize'
import type { FeatureVector } from './types'

/** Every field is optional; set fields must all match (AND). */
export interface PerfumeFilter {
  /** pigment family id, e.g. 'woods' */
  family?: string
  /** accord token, e.g. 'smoky' */
  accord?: string
  /** note as typed; matched on its canonical key */
  note?: string
  /** e.g. 'EDP'; case-insensitive */
  concentration?: string
}

export const FILTER_KEYS = ['family', 'accord', 'note', 'concentration'] as const

/** Longer values are not a family, accord, note or concentration name. */
export const MAX_FILTER_LENGTH = 60

/** What a filter change does to the current filter; a function, so quick edits compose. */
export type FilterUpdate = (current: PerfumeFilter) => PerfumeFilter

export interface FacetCount {
  value: string
  count: number
}

export interface Facets {
  families: FacetCount[]
  accords: FacetCount[]
  concentrations: FacetCount[]
  notes: FacetCount[]
}

export function isEmptyFilter(filter: PerfumeFilter): boolean {
  return FILTER_KEYS.every((key) => !filter[key])
}

/** A predicate for `rankSimilar`; the note is canonicalised once, not per perfume. */
export function filterPredicate(filter: PerfumeFilter): (v: FeatureVector) => boolean {
  const note = filter.note ? normalizeNote(filter.note) : undefined
  const concentration = filter.concentration?.toLowerCase()
  return (v) =>
    (!filter.family || v.family === filter.family) &&
    (!filter.accord || Object.hasOwn(v.accords, filter.accord)) &&
    (!note || Object.hasOwn(v.notes, note)) &&
    (!concentration || v.perfume.concentration?.toLowerCase() === concentration)
}

function counted(values: Iterable<string>): FacetCount[] {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((x, y) => y.count - x.count || x.value.localeCompare(y.value))
}

/** The values each filter can take in this corpus, most common first. */
export function facetsOf(vectors: readonly FeatureVector[]): Facets {
  return {
    families: counted(vectors.flatMap((v) => (v.family ? [v.family] : []))),
    accords: counted(vectors.flatMap((v) => Object.keys(v.accords))),
    concentrations: counted(
      vectors.flatMap((v) => (v.perfume.concentration ? [v.perfume.concentration] : [])),
    ),
    notes: counted(vectors.flatMap((v) => Object.keys(v.notes))),
  }
}
