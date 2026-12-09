import { FAMILY_BY_ID, NAME_LIMIT, searchNames, type PigmentFamily } from '@fde/domain'
import type { Corpus } from './corpus'
import type { PerfumeSummary } from './perfumes'

export const MAX_QUERY_LENGTH = 100
export const MAX_NAME_LIMIT = 50

export interface NameQuery {
  q: string
  family?: PigmentFamily
  limit: number
}

export type NameQueryParse = { ok: true; query: NameQuery } | { ok: false; error: string }

export interface NameSearchResult {
  results: (PerfumeSummary & { score: number })[]
  total: number
  confident: boolean
}

const isFamily = (value: string): value is PigmentFamily => Object.hasOwn(FAMILY_BY_ID, value)

/** `?q=&family=&limit=`: a query, a family, or both; the limit defaults to NAME_LIMIT. */
export function parseNameQuery(params: Record<string, string | undefined>): NameQueryParse {
  const q = params['q']?.trim() ?? ''
  const family = params['family']?.trim() ?? ''
  const rawLimit = params['limit']?.trim()
  if (q.length > MAX_QUERY_LENGTH) {
    return { ok: false, error: `q is longer than ${MAX_QUERY_LENGTH} characters` }
  }
  if (family !== '' && !isFamily(family)) return { ok: false, error: `unknown family: ${family}` }
  if (q === '' && family === '') return { ok: false, error: 'missing ?q=<text> or ?family=<id>' }
  const limit = rawLimit ? Number(rawLimit) : NAME_LIMIT
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_NAME_LIMIT) {
    return { ok: false, error: `limit must be a whole number from 1 to ${MAX_NAME_LIMIT}` }
  }
  return { ok: true, query: { q, limit, ...(family !== '' && { family: family as PigmentFamily }) } }
}

/** Name matches as card summaries, best first. */
export function nameSearchFor(corpus: Corpus, query: NameQuery): NameSearchResult {
  const { matches, total, confident } = searchNames(corpus.nameIndex, query.q, query)
  const results = matches.flatMap(({ slug, score }) => {
    const detail = corpus.detailBySlug.get(slug)
    if (!detail) return []
    const { name, brand, concentration, releaseYear, family } = detail
    return [{ slug, name, brand, concentration, releaseYear, family, score }]
  })
  return { results, total, confident }
}
