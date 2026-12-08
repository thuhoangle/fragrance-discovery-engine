import { buildFeatures } from './features'
import { similarity, type SimilarityResult, type SimilarityWeights } from './similarity'
import type { Dataset, FeatureVector, Perfume } from './types'

export interface RankedSimilar {
  perfume: Perfume
  result: SimilarityResult
}

/**
 * Rank every other perfume against `baseId`, best match first. Self is excluded,
 * and so is any candidate `keep` rejects (filters narrow first, similarity reranks).
 */
export function rankSimilar(
  baseId: string,
  perfumes: Perfume[],
  weights?: SimilarityWeights,
  dataset: Dataset = buildFeatures(perfumes),
  keep: (candidate: FeatureVector) => boolean = () => true,
): RankedSimilar[] {
  const base = dataset.vectors.find((v) => v.perfume.id === baseId)
  if (!base) return []

  const rows: RankedSimilar[] = []
  for (const vector of dataset.vectors) {
    if (vector.perfume.id === baseId || !keep(vector)) continue
    rows.push({ perfume: vector.perfume, result: similarity(base, vector, weights) })
  }
  return rows.sort((x, y) => y.result.score - x.result.score)
}
