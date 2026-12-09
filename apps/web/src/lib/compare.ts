import type { AxisDelta, MapAxis } from '@fde/domain'

interface AxisWords {
  low: string
  high: string
  /** comparative for B − A > 0 and < 0 */
  higher: string
  lower: string
}

export const AXIS_WORDS: Record<MapAxis, AxisWords> = {
  freshWarm: { low: 'bright', high: 'warm', higher: 'warmer', lower: 'brighter' },
  cleanSensual: { low: 'soapy', high: 'skin-like', higher: 'more skin-like', lower: 'soapier' },
}

/** Below this the two sit level on an axis; above the second step the gap is large. */
export const LEVEL = 0.08
export const LARGE = 0.25

/** "Santal 33 is a little warmer", in plain words, from B's side. */
export function deltaWords(delta: AxisDelta, nameB: string): string {
  const size = Math.abs(delta.delta)
  const words = AXIS_WORDS[delta.axis]
  if (size < LEVEL) return `about level on ${words.low} ↔ ${words.high}`
  const degree = size < LARGE ? 'a little' : 'much'
  return `${nameB} is ${degree} ${delta.delta > 0 ? words.higher : words.lower}`
}

/** Lower-case with accents stripped, so "Écorce" matches "ecorce". */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** The first `limit` candidates whose folded key contains the query; none for a blank query. */
export function pickMatches<T extends { key: string }>(candidates: readonly T[], query: string, limit = 8): T[] {
  const needle = foldForSearch(query.trim())
  if (needle === '') return []
  const hits: T[] = []
  for (const candidate of candidates) {
    if (!candidate.key.includes(needle)) continue
    hits.push(candidate)
    if (hits.length === limit) break
  }
  return hits
}
