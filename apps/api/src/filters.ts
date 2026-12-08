import { FILTER_KEYS, type PerfumeFilter } from '@fde/domain'

export const MAX_FILTER_LENGTH = 60

export type FilterParse = { ok: true; filter: PerfumeFilter } | { ok: false; error: string }

/** `?family=&accord=&note=&concentration=` → a filter of the trimmed, non-empty values. */
export function parseFilter(query: Record<string, string | undefined>): FilterParse {
  const filter: PerfumeFilter = {}
  for (const key of FILTER_KEYS) {
    const value = query[key]?.trim()
    if (!value) continue
    if (value.length > MAX_FILTER_LENGTH) {
      return { ok: false, error: `${key} is longer than ${MAX_FILTER_LENGTH} characters` }
    }
    filter[key] = value
  }
  return { ok: true, filter }
}
