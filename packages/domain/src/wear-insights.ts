// Wear-log insights: what the user reaches for by season and by occasion. A
// pattern is only reported when the logs behind it are enough to mean something.

import type { FeatureVector } from './types'

/** No pattern at all below this many logged wears of known perfumes. */
export const MIN_WEARS = 10
/** A season or occasion needs this many wears before it can carry a pattern. */
export const MIN_BUCKET_WEARS = 5
/** An accord must be in at least this share of the bucket's wears… */
export const MIN_ACCORD_SHARE = 0.5
/** …and this much more often than across all wears. */
export const MIN_ACCORD_LIFT = 0.2
/** A favourite must be at least this share of the bucket's wears, and at least 3 wears. */
export const MIN_FAVOURITE_SHARE = 0.4
const MIN_FAVOURITE_WEARS = 3
export const MAX_PATTERNS = 4

export type WearDimension = 'season' | 'occasion'

export interface WearInput {
  id: string
  season: string | null
  occasion: string | null
}

export interface WornPerfume {
  id: string
  name: string
  brand: string
  /** wears of it in the bucket */
  count: number
}

export interface AccordPattern {
  dimension: WearDimension
  /** the season or occasion, e.g. 'summer' */
  bucket: string
  accord: string
  /** share of the bucket's wears that carry the accord */
  share: number
  /** the same share across all wears */
  overall: number
  wears: number
  /** the bucket's perfumes that carry it, most worn first, at most 3 */
  perfumes: WornPerfume[]
}

export interface FavouritePattern {
  dimension: WearDimension
  bucket: string
  perfume: WornPerfume
  wears: number
}

export interface WearInsights {
  /** logged wears of perfumes the corpus holds */
  wearCount: number
  /** wears still to log before any pattern shows; 0 once they can */
  needed: number
  accords: AccordPattern[]
  favourites: FavouritePattern[]
}

interface Worn {
  vector: FeatureVector
  season: string | null
  occasion: string | null
}

function accordShares(wears: Worn[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { vector } of wears) {
    for (const accord of Object.keys(vector.accords)) {
      counts.set(accord, (counts.get(accord) ?? 0) + 1)
    }
  }
  return new Map([...counts].map(([accord, n]) => [accord, n / wears.length]))
}

function mostWorn(wears: Worn[], keep: (w: Worn) => boolean = () => true): WornPerfume[] {
  const byId = new Map<string, WornPerfume>()
  for (const { vector } of wears.filter(keep)) {
    const { id, name, brand } = vector.perfume
    const seen = byId.get(id)
    if (seen) seen.count += 1
    else byId.set(id, { id, name, brand, count: 1 })
  }
  return [...byId.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

function buckets(wears: Worn[], dimension: WearDimension): Map<string, Worn[]> {
  const out = new Map<string, Worn[]>()
  for (const wear of wears) {
    const key = wear[dimension]
    if (!key) continue
    const list = out.get(key)
    if (list) list.push(wear)
    else out.set(key, [wear])
  }
  return new Map([...out].filter(([, list]) => list.length >= MIN_BUCKET_WEARS))
}

function accordPatterns(
  dimension: WearDimension,
  groups: Map<string, Worn[]>,
  overall: Map<string, number>,
): AccordPattern[] {
  const out: AccordPattern[] = []
  for (const [bucket, list] of groups) {
    for (const [accord, share] of accordShares(list)) {
      const base = overall.get(accord) ?? 0
      if (share < MIN_ACCORD_SHARE || share - base < MIN_ACCORD_LIFT) continue
      const perfumes = mostWorn(list, (w) => accord in w.vector.accords).slice(0, 3)
      out.push({ dimension, bucket, accord, share, overall: base, wears: list.length, perfumes })
    }
  }
  return out
}

function favouritePatterns(
  dimension: WearDimension,
  groups: Map<string, Worn[]>,
): FavouritePattern[] {
  const out: FavouritePattern[] = []
  for (const [bucket, list] of groups) {
    const [top] = mostWorn(list)
    if (!top || top.count < MIN_FAVOURITE_WEARS) continue
    if (top.count / list.length < MIN_FAVOURITE_SHARE) continue
    out.push({ dimension, bucket, perfume: top, wears: list.length })
  }
  return out
}

/**
 * Season and occasion patterns from the user's wear logs. Wears of perfumes the
 * corpus does not hold are dropped; a wear with no season still counts for its
 * occasion, and the other way round.
 */
export function wearInsights(
  inputs: WearInput[],
  lookup: (id: string) => FeatureVector | undefined,
): WearInsights {
  const wears = inputs.flatMap((input): Worn[] => {
    const vector = lookup(input.id)
    return vector ? [{ vector, season: input.season, occasion: input.occasion }] : []
  })
  const needed = Math.max(0, MIN_WEARS - wears.length)
  if (needed > 0) return { wearCount: wears.length, needed, accords: [], favourites: [] }

  const overall = accordShares(wears)
  const dimensions: WearDimension[] = ['season', 'occasion']
  const groups = dimensions.map((d) => [d, buckets(wears, d)] as const)
  const accords = groups
    .flatMap(([d, byBucket]) => accordPatterns(d, byBucket, overall))
    .sort((a, b) => b.share - b.overall - (a.share - a.overall) || a.accord.localeCompare(b.accord))
    .slice(0, MAX_PATTERNS)
  const favourites = groups
    .flatMap(([d, byBucket]) => favouritePatterns(d, byBucket))
    .sort((a, b) => b.perfume.count / b.wears - a.perfume.count / a.wears || b.wears - a.wears)
    .slice(0, MAX_PATTERNS)
  return { wearCount: wears.length, needed: 0, accords, favourites }
}
