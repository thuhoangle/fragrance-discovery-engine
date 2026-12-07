import type { NoteLayer } from './normalize'

/**
 * The domain-owned perfume model. Pure data — no framework, no DB — so the same
 * shape is shared by the SPA, the API and future scripts. Identity is `id` (a
 * stable slug); the spike used an integer index, which does not survive a seed
 * reload, so the domain prefers an explicit id.
 */
export interface Perfume {
  id: string
  brand: string
  name: string
  releaseYear?: number
  concentration?: string
  /** position -> note names (pre-normalization is fine; buildFeatures roots them) */
  notes: Record<NoteLayer, string[]>
  /** normalized accord names — presence-only (the dataset has no accord strengths) */
  accords: string[]
}

export interface FeatureVector {
  perfume: Perfume
  /** accord name -> 1.0 (presence only) */
  accords: Record<string, number>
  /** note -> positionWeight * idf (rare + base notes weigh more) */
  notes: Record<string, number>
  /** derived pseudo-family: the first family-like accord, if any */
  family?: string
  /** [freshWarm, cleanSensual], each in [-1, 1]; null when no loaded accords */
  dims: [number, number] | null
  /** 0..1 honesty score — "how much do we actually know about this perfume" */
  completeness: number
}

export interface Dataset {
  perfumes: Perfume[]
  vectors: FeatureVector[]
  idf: Map<string, number>
}
