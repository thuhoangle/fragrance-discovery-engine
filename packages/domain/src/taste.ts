// The taste vector: a user's ratings folded into one FeatureVector, so "your taste"
// scores against any perfume with the same similarity() that ranks neighbours.

import { rankForYou, type ForYouRow } from './for-you'
import type { FeatureVector } from './types'

/** A wishlist entry pulls, but less than a "like" (1): wanting is not wearing. */
export const WISHLIST_WEIGHT = 0.5
/** The plan's cold-start rule: no profile insights below this many ratings. */
export const MIN_RATINGS = 8
export const MAX_LIKED_ACCORDS = 5
export const MAX_DISLIKED_ACCORDS = 3
export const MAX_ACCORD_SOURCES = 3

export interface TasteRating {
  id: string
  /** `ratings.score`, −2 (dislike) … +2 (love) */
  score: number
}

export type SignalSource = 'rating' | 'wishlist'

export interface TasteSignal {
  id: string
  /** signed pull on the taste vector: the rating score, or WISHLIST_WEIGHT */
  weight: number
  source: SignalSource
}

/** One of the user's own perfumes behind an accord pull. */
export interface AccordSource {
  id: string
  name: string
  brand: string
  weight: number
  source: SignalSource
}

export interface AccordPull {
  name: string
  /** signed part of the taste's total accord mass; |share| sums to 1 over all accords */
  share: number
  /** the user's perfumes that carry this accord and pull its way, strongest first */
  sources: AccordSource[]
}

export interface Taste {
  /** null when no signal moved it: nothing rated, only "meh", or pulls that cancel out */
  vector: FeatureVector | null
  liked: AccordPull[]
  disliked: AccordPull[]
  /** rated perfumes found in the corpus, "meh" included */
  ratingCount: number
  /** signal ids the corpus does not hold (unknown or merged perfumes) */
  missing: string[]
}

/** Ratings plus wishlist; a perfume that is both keeps only its rating. */
export function tasteSignals(ratings: TasteRating[], wishlist: string[]): TasteSignal[] {
  const rated = new Set(ratings.map((r) => r.id))
  const wished = [...new Set(wishlist)].filter((id) => !rated.has(id))
  return [
    ...ratings.map((r): TasteSignal => ({ id: r.id, weight: r.score, source: 'rating' })),
    ...wished.map((id): TasteSignal => ({ id, weight: WISHLIST_WEIGHT, source: 'wishlist' })),
  ]
}

/** How many more ratings before the profile shows anything. */
export function ratingsNeeded(ratingCount: number): number {
  return Math.max(0, MIN_RATINGS - ratingCount)
}

interface Used {
  signal: TasteSignal
  vector: FeatureVector
}

function unit(v: Record<string, number>): Record<string, number> {
  let sum = 0
  for (const x of Object.values(v)) sum += x * x
  const norm = Math.sqrt(sum)
  if (norm === 0) return {}
  const out: Record<string, number> = {}
  for (const [k, x] of Object.entries(v)) if (x !== 0) out[k] = x / norm
  return out
}

function addScaled(into: Record<string, number>, v: Record<string, number>, w: number): void {
  for (const [k, x] of Object.entries(v)) into[k] = (into[k] ?? 0) + w * x
}

function accordPulls(sums: Record<string, number>, used: Used[]): AccordPull[] {
  const mass = Object.values(sums).reduce((s, x) => s + Math.abs(x), 0)
  if (mass === 0) return []
  return Object.entries(sums)
    .filter(([, x]) => x !== 0)
    .map(([name, x]): AccordPull => {
      const sources = used
        .filter((u) => name in u.vector.accords && Math.sign(u.signal.weight) === Math.sign(x))
        .sort(
          (a, b) =>
            Math.abs(b.signal.weight) - Math.abs(a.signal.weight) ||
            a.vector.perfume.name.localeCompare(b.vector.perfume.name),
        )
        .slice(0, MAX_ACCORD_SOURCES)
        .map(({ signal, vector }) => ({
          id: signal.id,
          name: vector.perfume.name,
          brand: vector.perfume.brand,
          weight: signal.weight,
          source: signal.source,
        }))
      return { name, share: x / mass, sources }
    })
}

/** Σ w·dims / Σ|w| over the perfumes that have axis positions. */
function lean(used: Used[]): [number, number] | null {
  let fw = 0
  let cs = 0
  let total = 0
  for (const { signal, vector } of used) {
    if (vector.dims === null) continue
    fw += signal.weight * vector.dims[0]
    cs += signal.weight * vector.dims[1]
    total += Math.abs(signal.weight)
  }
  return total === 0 ? null : [fw / total, cs / total]
}

/**
 * Σ (weight × perfume vector), normalised. Each perfume's accords and notes are
 * scaled to unit length first, so a perfume with 20 listed notes pulls no harder
 * than one with 5; the sums are then scaled to unit length again. Negative
 * weights push away, so a disliked accord ends up negative.
 */
export function buildTaste(
  signals: TasteSignal[],
  lookup: (id: string) => FeatureVector | undefined,
): Taste {
  const missing: string[] = []
  const used: Used[] = []
  let ratingCount = 0
  for (const signal of signals) {
    const vector = lookup(signal.id)
    if (!vector) {
      missing.push(signal.id)
      continue
    }
    if (signal.source === 'rating') ratingCount += 1
    if (signal.weight !== 0) used.push({ signal, vector })
  }

  const accordSums: Record<string, number> = {}
  const noteSums: Record<string, number> = {}
  for (const { signal, vector } of used) {
    addScaled(accordSums, unit(vector.accords), signal.weight)
    addScaled(noteSums, unit(vector.notes), signal.weight)
  }

  const accords = unit(accordSums)
  const notes = unit(noteSums)
  const dims = lean(used)
  const empty = Object.keys(accords).length === 0 && Object.keys(notes).length === 0
  const pulls = accordPulls(accordSums, used)

  return {
    vector:
      empty && dims === null
        ? null
        : {
            perfume: {
              id: 'taste',
              brand: '',
              name: 'Your taste',
              notes: { top: [], middle: [], base: [] },
              accords: [],
            },
            accords,
            notes,
            family: undefined,
            dims,
            completeness: 1,
          },
    liked: pulls
      .filter((p) => p.share > 0)
      .sort((a, b) => b.share - a.share || a.name.localeCompare(b.name))
      .slice(0, MAX_LIKED_ACCORDS),
    disliked: pulls
      .filter((p) => p.share < 0)
      .sort((a, b) => a.share - b.share || a.name.localeCompare(b.name))
      .slice(0, MAX_DISLIKED_ACCORDS),
    ratingCount,
    missing,
  }
}

export interface TasteProfile {
  ratingCount: number
  /** ratings still to give before the profile shows; 0 once it does */
  needed: number
  missing: string[]
  /** empty until `needed` reaches 0 */
  liked: AccordPull[]
  disliked: AccordPull[]
  lean: { freshWarm: number; cleanSensual: number } | null
  /** empty until `needed` reaches 0 */
  forYou: ForYouRow[]
}

/**
 * What the profile screen shows: the taste's insights and the "for you" list from
 * `candidates`, all held back below MIN_RATINGS. `wardrobe` (owned, tried… but
 * not wishlisted) only keeps those perfumes off the list; it does not pull.
 */
export function tasteProfile(
  ratings: TasteRating[],
  wishlist: string[],
  lookup: (id: string) => FeatureVector | undefined,
  candidates: readonly FeatureVector[] = [],
  wardrobe: readonly string[] = [],
): TasteProfile {
  const signals = tasteSignals(ratings, wishlist)
  const taste = buildTaste(signals, lookup)
  const needed = ratingsNeeded(taste.ratingCount)
  const dims = needed === 0 ? (taste.vector?.dims ?? null) : null
  return {
    ratingCount: taste.ratingCount,
    needed,
    missing: taste.missing,
    liked: needed === 0 ? taste.liked : [],
    disliked: needed === 0 ? taste.disliked : [],
    lean: dims && { freshWarm: dims[0], cleanSensual: dims[1] },
    forYou: needed === 0 ? rankForYou(taste, signals, lookup, candidates, wardrobe) : [],
  }
}
