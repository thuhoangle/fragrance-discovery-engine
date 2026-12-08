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
const LEVEL = 0.08
const LARGE = 0.25

/** "Santal 33 is a little warmer", in plain words, from B's side. */
export function deltaWords(delta: AxisDelta, nameB: string): string {
  const size = Math.abs(delta.delta)
  const words = AXIS_WORDS[delta.axis]
  if (size < LEVEL) return `about level on ${words.low} ↔ ${words.high}`
  const degree = size < LARGE ? 'a little' : 'much'
  return `${nameB} is ${degree} ${delta.delta > 0 ? words.higher : words.lower}`
}

/** Case- and accent-insensitive "contains", for the perfume picker. */
export function matchesQuery(text: string, query: string): boolean {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
  return fold(text).includes(fold(query.trim()))
}
