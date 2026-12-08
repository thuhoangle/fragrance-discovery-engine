// The similarity formula. Pure, unit-tested, and the one place weights live.
// Ported verbatim from spike/src/similarity.ts (issues parked: see the spike).

import type { FeatureVector } from './types'

export interface SimilarityWeights {
  accords: number
  notes: number
  family: number
  dims: number
}

/** Starting weights from the plan — a guess, tuned against the golden set. */
export const SIM_WEIGHTS: SimilarityWeights = { accords: 0.4, notes: 0.3, family: 0.15, dims: 0.15 }

/**
 * A component we simply cannot compute (empty vector of notes/accords) is UNKNOWN,
 * not "maximally dissimilar": neutral 0.5. The completeness penalty — not the
 * cosine — is what carries the "we know little about this" signal.
 */
const UNKNOWN = 0.5
/** Different families still share something (adjacency matrix is a later refinement). */
export const FAMILY_MISMATCH = 0.25

export type ComponentName = keyof SimilarityWeights

export interface SimilarityResult {
  /** final score in [0,1]: raw × penalty */
  score: number
  /** weighted sum of components, before penalty */
  raw: number
  /** min(a.completeness, b.completeness): the pair is as well described as its sparser side */
  completeness: number
  /** completenessPenalty(completeness), the multiplier applied to raw */
  penalty: number
  components: Record<ComponentName, number>
}

/**
 * The least a pair keeps of its raw score when one side has no data at all.
 * 0.5 (was an implicit 0, score = raw × completeness): Scento-neighbour mean rank
 * 40.2 → 27.0 and top-10 57% → 61%, golden-set label agreement 0.787 → 0.766 (one
 * flip over 12 pairs). See `pnpm eval:agreement` and the M3 slice ③ PR.
 */
export const PENALTY_FLOOR = 0.5

/** Completeness in [0,1] → score multiplier in [floor, 1]; monotone, 1 at full data. */
export function completenessPenalty(completeness: number, floor: number = PENALTY_FLOOR): number {
  const c = Math.min(1, Math.max(0, completeness))
  return floor + (1 - floor) * c
}

/** Cosine similarity over sparse weight vectors; null when either side is empty. */
export function cosine(a: Record<string, number>, b: Record<string, number>): number | null {
  let na = 0
  let nb = 0
  for (const k of Object.keys(a)) {
    const v = a[k]
    if (v !== undefined) na += v * v
  }
  for (const k of Object.keys(b)) {
    const v = b[k]
    if (v !== undefined) nb += v * v
  }
  if (na === 0 || nb === 0) return null
  const [small, large] = Object.keys(a).length <= Object.keys(b).length ? [a, b] : [b, a]
  let dot = 0
  for (const k of Object.keys(small)) {
    const sv = small[k]
    const lv = large[k]
    if (sv !== undefined && lv !== undefined) dot += sv * lv
  }
  return dot / Math.sqrt(na * nb)
}

function familySimilarity(a: string | undefined, b: string | undefined): number {
  if (a === undefined || b === undefined) return UNKNOWN
  return a === b ? 1 : FAMILY_MISMATCH
}

function dimSimilarity(a: [number, number] | null, b: [number, number] | null): number {
  if (a === null || b === null) return UNKNOWN
  const d = Math.hypot(a[0] - b[0], a[1] - b[1])
  return Math.max(0, 1 - d / (2 * Math.SQRT2))
}

export function similarity(
  a: FeatureVector,
  b: FeatureVector,
  weights: SimilarityWeights = SIM_WEIGHTS,
): SimilarityResult {
  const components = {
    accords: cosine(a.accords, b.accords) ?? UNKNOWN,
    notes: cosine(a.notes, b.notes) ?? UNKNOWN,
    family: familySimilarity(a.family, b.family),
    dims: dimSimilarity(a.dims, b.dims),
  }
  const raw =
    weights.accords * components.accords +
    weights.notes * components.notes +
    weights.family * components.family +
    weights.dims * components.dims
  const completeness = Math.min(a.completeness, b.completeness)
  const penalty = completenessPenalty(completeness)
  return { score: raw * penalty, raw, completeness, penalty, components }
}

