import { normalizeToken } from './normalize'

export interface NameEntry {
  slug: string
  name: string
  brand: string
  /** pigment family id, e.g. 'woods' */
  family: string | null
}

export interface NameMatch {
  slug: string
  score: number
}

export interface NameSearch {
  matches: NameMatch[]
  /** every match above MIN_NAME_SCORE, before the limit */
  total: number
  /** the top match clearly beats the rest, so a caller may act on it without asking */
  confident: boolean
}

interface IndexedEntry {
  entry: NameEntry
  sortKey: string
  name: Set<string>
  full: Set<string>
}

export type NameIndex = readonly IndexedEntry[]

export const NAME_LIMIT = 10
/** below this a match is noise, not a near-miss */
export const MIN_NAME_SCORE = 0.3
/** the top score needed before a match counts as confident */
export const CONFIDENT_SCORE = 0.6
/** the lead over the runner-up needed before a match counts as confident */
export const CONFIDENT_LEAD = 0.15

const NOISE_WORDS = new Set(['by', 'the', 'and', 'of'])

/** Normalised words of a name or query: accents, case and punctuation folded, noise dropped. */
export function nameWords(text: string): string[] {
  return normalizeToken(text)
    .split(' ')
    .filter((word) => word !== '' && !NOISE_WORDS.has(word))
}

/** Trigrams of each word padded like pg_trgm ("  ab", " ab", "ab "), so short words still count. */
export function trigrams(words: readonly string[]): Set<string> {
  const grams = new Set<string>()
  for (const word of words) {
    const padded = `  ${word} `
    for (let i = 0; i + 3 <= padded.length; i++) grams.add(padded.slice(i, i + 3))
  }
  return grams
}

function overlap(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let shared = 0
  for (const gram of a) if (b.has(gram)) shared++
  return shared
}

/** Share of the query's trigrams found in the target: 1 when the query sits inside it. */
export function coverage(query: ReadonlySet<string>, target: ReadonlySet<string>): number {
  return query.size === 0 ? 0 : overlap(query, target) / query.size
}

/** Dice coefficient: 1 only when both sides hold the same trigrams. */
export function dice(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  const total = a.size + b.size
  return total === 0 ? 0 : (2 * overlap(a, b)) / total
}

/**
 * How well a query matches one perfume, in [0, 1]. `name` holds the perfume
 * name's trigrams; `full` holds brand + name, so "creed aventus" and a
 * brand-only "creed" can match.
 */
function scoreEntry(query: ReadonlySet<string>, name: ReadonlySet<string>, full: ReadonlySet<string>): number {
  const blend = (target: ReadonlySet<string>) => (coverage(query, target) + dice(query, target)) / 2
  return Math.max(blend(name), blend(full))
}

/** Precompute trigrams once per corpus load; searches then only scan. */
export function buildNameIndex(entries: readonly NameEntry[]): NameIndex {
  return entries.map((entry) => {
    const nameGrams = trigrams(nameWords(entry.name))
    return {
      entry,
      sortKey: `${normalizeToken(entry.brand)} ${normalizeToken(entry.name)}`,
      name: nameGrams,
      full: trigrams(nameWords(`${entry.brand} ${entry.name}`)),
    }
  })
}

function byScoreThenName(a: { score: number; key: string }, b: { score: number; key: string }): number {
  return b.score - a.score || a.key.localeCompare(b.key)
}

/**
 * Perfumes whose name or brand matches `query`, best first, ties by brand and
 * name. With an empty query and a `family`, every perfume in that family comes
 * back in name order (score 1), which is what the Explore family link lists.
 */
export function searchNames(
  index: NameIndex,
  query: string,
  options: { family?: string; limit?: number } = {},
): NameSearch {
  const limit = options.limit ?? NAME_LIMIT
  const pool = options.family ? index.filter((e) => e.entry.family === options.family) : index
  const queryGrams = trigrams(nameWords(query))
  // Only a truly empty query lists the family; noise-only text ("the") matches nothing.
  const listFamily = query.trim() === '' && options.family !== undefined

  const scored: { slug: string; score: number; key: string }[] = []
  for (const item of pool) {
    const score = queryGrams.size === 0 ? (listFamily ? 1 : 0) : scoreEntry(queryGrams, item.name, item.full)
    if (score >= MIN_NAME_SCORE) scored.push({ slug: item.entry.slug, score, key: item.sortKey })
  }
  scored.sort(byScoreThenName)

  const [top, second] = scored
  const confident =
    queryGrams.size > 0 &&
    top !== undefined &&
    top.score >= CONFIDENT_SCORE &&
    top.score - (second?.score ?? 0) >= CONFIDENT_LEAD
  return {
    total: scored.length,
    matches: scored.slice(0, limit).map(({ slug, score }) => ({ slug, score: Math.round(score * 1000) / 1000 })),
    confident,
  }
}
