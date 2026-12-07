import { buildFeatures } from './features'
import { similarity, type SimilarityResult, type SimilarityWeights } from './similarity'
import type { Dataset, Perfume } from './types'

export interface RankedSimilar {
  perfume: Perfume
  result: SimilarityResult
}

/**
 * Rank every other perfume against `baseId`, best match first. Self is excluded.
 * Builds the feature dataset once and caches it on first call for a corpus.
 */
export function rankSimilar(
  baseId: string,
  perfumes: Perfume[],
  weights?: SimilarityWeights,
  dataset: Dataset = buildFeatures(perfumes),
): RankedSimilar[] {
  const base = dataset.vectors.find((v) => v.perfume.id === baseId)
  if (!base) return []

  const rows: RankedSimilar[] = []
  for (const vector of dataset.vectors) {
    if (vector.perfume.id === baseId) continue
    rows.push({ perfume: vector.perfume, result: similarity(base, vector, weights) })
  }
  return rows.sort((x, y) => y.result.score - x.result.score)
}
