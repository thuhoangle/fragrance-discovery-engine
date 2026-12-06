// Deterministic explanations: because the score is a sum of parts, we can say
// WHERE a match comes from. Returns data, not prose.

import type { FeatureVector } from './features';
import type { SimilarityWeights } from './similarity';
import { similarity } from './similarity';

export interface SharedNote {
  note: string;
  /** idf — rarer notes are more meaningful in a match */
  significance: number;
  /** this note's share of the notes component's raw similarity */
  shareOfNotes: number;
}

export interface Explanation {
  score: number;
  raw: number;
  /** each component's share of the pre-penalty score (they sum to ~1) */
  componentShares: { accords: number; notes: number; family: number; dims: number };
  sharedNotes: SharedNote[];
  notesOnlyInA: { note: string; significance: number }[];
  notesOnlyInB: { note: string; significance: number }[];
  sharedAccords: string[];
  accordDiffs: { onlyInA: string[]; onlyInB: string[] };
  /** b relative to a: positive = b is warmer / more sensual */
  dimDelta: { freshWarm: number; cleanSensual: number } | null;
  completeness: { a: number; b: number };
}

export function explain(
  a: FeatureVector,
  b: FeatureVector,
  idf: Map<string, number>,
  weights: SimilarityWeights,
): Explanation {
  const res = similarity(a, b, weights);
  const sig = (n: string) => idf.get(n) ?? 1;

  const sharedAll = Object.keys(a.notes)
    .filter((n) => n in b.notes)
    .map((n) => ({ note: n, significance: sig(n) }))
    .sort((x, y) => y.significance - x.significance);
  const totalSig = sharedAll.reduce((s, x) => s + x.significance, 0);
  const sharedNotes: SharedNote[] = sharedAll.slice(0, 5).map((x) => ({
    note: x.note,
    significance: x.significance,
    shareOfNotes: totalSig > 0 ? x.significance / totalSig : 0,
  }));

  const topDiff = (only: string[]) =>
    only.map((n) => ({ note: n, significance: sig(n) }))
      .sort((x, y) => y.significance - x.significance)
      .slice(0, 3);

  const notesOnlyInA = topDiff(Object.keys(a.notes).filter((n) => !(n in b.notes)));
  const notesOnlyInB = topDiff(Object.keys(b.notes).filter((n) => !(n in a.notes)));

  const accA = Object.keys(a.accords);
  const accB = Object.keys(b.accords);
  const sharedAccords = accA.filter((x) => x in b.accords);
  const accordDiffs = {
    onlyInA: accA.filter((x) => !(x in b.accords)),
    onlyInB: accB.filter((x) => !(x in a.accords)),
  };

  const dimDelta =
    a.dims && b.dims
      ? { freshWarm: b.dims[0] - a.dims[0], cleanSensual: b.dims[1] - a.dims[1] }
      : null;

  const { accords, notes, family, dims } = res.components;
  const componentShares = {
    accords: (weights.accords * accords) / res.raw,
    notes: (weights.notes * notes) / res.raw,
    family: (weights.family * family) / res.raw,
    dims: (weights.dims * dims) / res.raw,
  };

  return {
    score: res.score,
    raw: res.raw,
    componentShares,
    sharedNotes,
    notesOnlyInA,
    notesOnlyInB,
    sharedAccords,
    accordDiffs,
    dimDelta,
    completeness: { a: a.completeness, b: b.completeness },
  };
}