import { FAMILY_BY_ID, FILTER_KEYS, type PerfumeFilter } from '@fde/domain'

export type FilterKey = (typeof FILTER_KEYS)[number]

export interface FilterChip {
  key: FilterKey
  label: string
}

/** A copy of `filter` with `key` set, or removed when the value is blank. */
export function setFilterField(
  filter: PerfumeFilter,
  key: FilterKey,
  value: string,
): PerfumeFilter {
  const next: PerfumeFilter = { ...filter }
  const trimmed = value.trim()
  if (trimmed) next[key] = trimmed
  else delete next[key]
  return next
}

export function familyLabel(id: string): string {
  return Object.hasOwn(FAMILY_BY_ID, id) ? FAMILY_BY_ID[id as keyof typeof FAMILY_BY_ID].label : id
}

/** One chip per set field, in the fixed filter order. */
export function filterChips(filter: PerfumeFilter): FilterChip[] {
  return FILTER_KEYS.flatMap((key) => {
    const value = filter[key]
    if (!value) return []
    const shown = key === 'family' ? familyLabel(value) : value
    return [{ key, label: `${key}: ${shown}` }]
  })
}

/** e.g. '12 perfumes match · top 10 shown'; null without a filter. */
export function matchSummary(filterSet: boolean, candidates: number, shown: number): string | null {
  if (!filterSet) return null
  if (candidates === 0) return 'nothing in the catalogue matches these filters'
  const noun = candidates === 1 ? 'perfume matches' : 'perfumes match'
  const counted = `${candidates} ${noun}`
  return candidates > shown ? `${counted} · top ${shown} shown` : counted
}
