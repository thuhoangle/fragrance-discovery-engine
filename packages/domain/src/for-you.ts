// "For you": corpus perfumes the user has not rated or wishlisted, ranked against
// the taste vector, each explained by the user's own perfumes it sits closest to.

import { similarity } from './similarity'
import type { AccordSource, Taste, TasteSignal } from './taste'
import type { FeatureVector } from './types'

export const FOR_YOU_LIMIT = 10
export const MAX_BECAUSE = 2

export interface ForYouRow {
  id: string
  name: string
  brand: string
  family?: string
  /** similarity to the taste vector; only the order is meaningful */
  score: number
  /** the user's loved or liked perfumes closest to this one that share a trait with it */
  because: AccordSource[]
  /** accords it carries from the taste's "drawn to" list */
  accords: string[]
  /** accords it carries from the taste's "steer away from" list */
  avoid: string[]
}

function sharesAnything(a: FeatureVector, b: FeatureVector): boolean {
  return (
    Object.keys(a.accords).some((k) => k in b.accords) ||
    Object.keys(a.notes).some((k) => k in b.notes)
  )
}

/** Only a perfume that shares an accord or a note with the candidate can be its reason. */
function closestLoved(
  candidate: FeatureVector,
  loved: { signal: TasteSignal; vector: FeatureVector }[],
): AccordSource[] {
  return loved
    .filter((entry) => sharesAnything(entry.vector, candidate))
    .map((entry) => ({ entry, score: similarity(entry.vector, candidate).score }))
    .sort(
      (a, b) =>
        b.score - a.score || a.entry.vector.perfume.name.localeCompare(b.entry.vector.perfume.name),
    )
    .slice(0, MAX_BECAUSE)
    .map(({ entry: { signal, vector } }) => ({
      id: signal.id,
      name: vector.perfume.name,
      brand: vector.perfume.brand,
      weight: signal.weight,
      source: signal.source,
    }))
}

/**
 * The best `limit` candidates by similarity to the taste vector. Anything the user
 * rated (meh included), wishlisted or holds in the wardrobe (`known`) is left out:
 * they already know it. Only
 * ratings that pulled toward the taste (love, like) can be cited as "because".
 */
export function rankForYou(
  taste: Taste,
  signals: TasteSignal[],
  lookup: (id: string) => FeatureVector | undefined,
  candidates: readonly FeatureVector[],
  wardrobe: readonly string[] = [],
): ForYouRow[] {
  const vector = taste.vector
  if (!vector) return []
  const known = new Set([...signals.map((s) => s.id), ...wardrobe])
  const loved = signals.flatMap((signal) => {
    const found = signal.source === 'rating' && signal.weight > 0 ? lookup(signal.id) : undefined
    return found ? [{ signal, vector: found }] : []
  })
  const liked = taste.liked.map((p) => p.name)
  const disliked = taste.disliked.map((p) => p.name)

  return candidates
    .filter((c) => !known.has(c.perfume.id))
    .map((candidate) => ({ candidate, score: similarity(vector, candidate).score }))
    .sort(
      (a, b) => b.score - a.score || a.candidate.perfume.id.localeCompare(b.candidate.perfume.id),
    )
    .slice(0, FOR_YOU_LIMIT)
    .map(({ candidate, score }): ForYouRow => ({
      id: candidate.perfume.id,
      name: candidate.perfume.name,
      brand: candidate.perfume.brand,
      ...(candidate.family !== undefined && { family: candidate.family }),
      score,
      because: closestLoved(candidate, loved),
      accords: liked.filter((a) => a in candidate.accords),
      avoid: disliked.filter((a) => a in candidate.accords),
    }))
}
