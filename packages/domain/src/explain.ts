// Deterministic match explanations. The score is a weighted sum and a cosine is a
// sum over shared keys, so each shared note or accord's part of the score is exact.
// Returns structured data for chips and bars; no prose, no LLM.

import { cosine, SIM_WEIGHTS, similarity, type SimilarityWeights } from './similarity'
import type { FeatureVector } from './types'

export type TraitKind = 'note' | 'accord'

export interface SharedNote {
  /** canonical note key */
  name: string
  /** this note's part of the pre-penalty score, 0..1 */
  share: number
}

export interface TraitDiff {
  kind: TraitKind
  name: string
}

export type DimAxis = 'freshWarm' | 'cleanSensual'

export interface DimDelta {
  axis: DimAxis
  /** candidate minus base, in axis units ([-1, 1] per side, so [-2, 2]) */
  delta: number
  /** the direction in words, e.g. 'warmer' */
  label: string
}

export type DataNoteReason = 'no-notes' | 'few-notes' | 'no-accords'

export interface DataNote {
  side: 'base' | 'candidate'
  reason: DataNoteReason
  noteCount: number
}

export interface MatchExplanation {
  shares: {
    /** strongest shared notes first, at most MAX_SHARED_NOTES */
    notes: SharedNote[]
    /** every shared accord; accords are presence-only, so each weighs the same */
    accords: string[]
    /** part of the pre-penalty score from all shared notes, 0..1 */
    noteShare: number
    /** part of the pre-penalty score from all shared accords, 0..1 */
    accordShare: number
  }
  differs: {
    dims: DimDelta[]
    /** traits the candidate has and the base lacks */
    adds: TraitDiff[]
    /** traits the base has and the candidate lacks */
    lacks: TraitDiff[]
  }
  dataNotes: DataNote[]
}

/** One place that knows which tuple index is which axis (features.ts owns the tuple). */
export const DIM_AXES: Record<
  DimAxis,
  { index: 0 | 1; low: string; high: string; up: string; down: string }
> = {
  freshWarm: { index: 0, low: 'fresh', high: 'warm', up: 'warmer', down: 'fresher' },
  cleanSensual: { index: 1, low: 'clean', high: 'sensual', up: 'more sensual', down: 'cleaner' },
}

export const MAX_SHARED_NOTES = 4
export const MAX_DIFFS = 3
/** Smaller axis moves are noise from the hand-made loadings, not a felt difference. */
export const MIN_DIM_DELTA = 0.1
/** Below this many notes the notes component rests on too little to trust. */
export const FEW_NOTES = 5

function norm(v: Record<string, number>): number {
  let sum = 0
  for (const x of Object.values(v)) sum += x * x
  return Math.sqrt(sum)
}

/** Each shared key's term of the cosine, scaled by the component weight and over `raw`. */
function sharedTerms(
  a: Record<string, number>,
  b: Record<string, number>,
  weight: number,
  raw: number,
): SharedNote[] {
  // An empty side scores neutral 0.5, which no shared trait caused.
  if (cosine(a, b) === null || raw <= 0) return []
  const denom = norm(a) * norm(b)
  const out: SharedNote[] = []
  for (const [name, av] of Object.entries(a)) {
    const bv = b[name]
    if (bv !== undefined) out.push({ name, share: (weight * av * bv) / (denom * raw) })
  }
  return out.sort((x, y) => y.share - x.share || x.name.localeCompare(y.name))
}

function total(terms: SharedNote[]): number {
  return terms.reduce((sum, t) => sum + t.share, 0)
}

function byWeightThenName(weights: Record<string, number>) {
  return (x: string, y: string) => (weights[y] ?? 0) - (weights[x] ?? 0) || x.localeCompare(y)
}

/** Accords first (they change the character), then the most distinctive notes. */
function onlyIn(from: FeatureVector, other: FeatureVector): TraitDiff[] {
  const accords = Object.keys(from.accords)
    .filter((k) => !(k in other.accords))
    .sort((x, y) => x.localeCompare(y))
    .map((name): TraitDiff => ({ kind: 'accord', name }))
  const notes = Object.keys(from.notes)
    .filter((k) => !(k in other.notes))
    .sort(byWeightThenName(from.notes))
    .map((name): TraitDiff => ({ kind: 'note', name }))
  return [...accords, ...notes].slice(0, MAX_DIFFS)
}

function dimDeltas(base: FeatureVector, candidate: FeatureVector): DimDelta[] {
  if (base.dims === null || candidate.dims === null) return []
  const out: DimDelta[] = []
  for (const [axis, spec] of Object.entries(DIM_AXES) as [DimAxis, (typeof DIM_AXES)[DimAxis]][]) {
    const delta = candidate.dims[spec.index] - base.dims[spec.index]
    if (Math.abs(delta) >= MIN_DIM_DELTA) {
      out.push({ axis, delta, label: delta > 0 ? spec.up : spec.down })
    }
  }
  return out
}

/** Mirrors the completeness formula in features.ts: note count and accord presence. */
function dataNotesFor(side: DataNote['side'], v: FeatureVector): DataNote[] {
  const noteCount = Object.keys(v.notes).length
  const out: DataNote[] = []
  if (noteCount === 0) out.push({ side, reason: 'no-notes', noteCount })
  else if (noteCount < FEW_NOTES) out.push({ side, reason: 'few-notes', noteCount })
  if (Object.keys(v.accords).length === 0) out.push({ side, reason: 'no-accords', noteCount })
  return out
}

/**
 * Why `candidate` ranks where it does against `base`: what they share and how much
 * of the score that is, how the candidate differs, and where the data is thin.
 * Swapping the arguments keeps the shares, negates the deltas and swaps adds/lacks.
 */
export function explainMatch(
  base: FeatureVector,
  candidate: FeatureVector,
  weights: SimilarityWeights = SIM_WEIGHTS,
): MatchExplanation {
  const { raw } = similarity(base, candidate, weights)
  const notes = sharedTerms(base.notes, candidate.notes, weights.notes, raw)
  const accords = sharedTerms(base.accords, candidate.accords, weights.accords, raw)

  return {
    shares: {
      notes: notes.slice(0, MAX_SHARED_NOTES),
      accords: accords.map((t) => t.name).sort((x, y) => x.localeCompare(y)),
      noteShare: total(notes),
      accordShare: total(accords),
    },
    differs: {
      dims: dimDeltas(base, candidate),
      adds: onlyIn(candidate, base),
      lacks: onlyIn(base, candidate),
    },
    dataNotes: [...dataNotesFor('base', base), ...dataNotesFor('candidate', candidate)],
  }
}
