// Feature vectors: turning raw perfume rows into the math objects similarity
// operates on. Ported from spike/src/features.ts (validated in the spike).

import { POSITION_WEIGHTS, type NoteLayer } from './normalize'
import type { Dataset, Perfume } from './types'

/** Accords that function as scent families in Parfumo's vocabulary. */
export const FAMILY_BY_ACCORD: Record<string, string> = {
  floral: 'floral',
  woody: 'woody',
  citrus: 'citrus',
  oriental: 'oriental',
  gourmand: 'gourmand',
  aquatic: 'aquatic',
  chypre: 'chypre',
  fougere: 'fougere',
}

/** Hand-made, deliberately small: mean of loadings of present accords, each axis in [-1,1]. */
export const AXIS_LOADINGS = {
  freshWarm: {
    citrus: -0.9, aquatic: -0.8, fresh: -0.7, green: -0.5, fruity: -0.2,
    powdery: 0.3, sweet: 0.5, resinous: 0.6, smoky: 0.5, gourmand: 0.8, oriental: 0.8,
  },
  // Soapy (fresh, powdery) to skin (animal, creamy). Warm accords stay off this axis
  // so it does not repeat freshWarm: oriental at +0.6 here made the axes correlate 0.78.
  cleanSensual: {
    aquatic: -0.7, fresh: -0.6, powdery: -0.4, green: -0.3, citrus: -0.2,
    gourmand: 0.2, smoky: 0.3, creamy: 0.7, animal: 0.9,
  },
} as const

export function buildFeatures(perfumes: Perfume[]): Dataset {
  const N = perfumes.length

  // document frequency: how many perfumes contain each note
  const df = new Map<string, number>()
  for (const p of perfumes) {
    const uniq = new Set<string>()
    for (const layer of Object.keys(p.notes) as NoteLayer[]) for (const n of p.notes[layer]) uniq.add(n)
    for (const n of uniq) df.set(n, (df.get(n) ?? 0) + 1)
  }

  // smoothed idf, scikit-learn style: log((1+N)/(1+df)) + 1
  const idf = new Map<string, number>()
  for (const [note, d] of df) idf.set(note, Math.log((1 + N) / (1 + d)) + 1)

  const vectors = perfumes.map((p) => {
    const notes: Record<string, number> = {}
    for (const layer of Object.keys(p.notes) as NoteLayer[]) {
      const w = POSITION_WEIGHTS[layer]
      for (const n of p.notes[layer]) {
        // a note in several layers keeps its strongest layer's weight
        notes[n] = Math.max(notes[n] ?? 0, w * (idf.get(n) ?? 1))
      }
    }

    const accords: Record<string, number> = {}
    for (const a of p.accords) accords[a] = 1

    let family: string | undefined
    for (const a of p.accords) {
      const f = FAMILY_BY_ACCORD[a]
      if (f) {
        family = f
        break
      }
    }

    const dims = axisDims(p.accords)
    const nNotes = Object.keys(notes).length
    const completeness = 0.5 * Math.min(1, nNotes / 10) + 0.5 * (p.accords.length > 0 ? 1 : 0)

    return { perfume: p, accords, notes, family, dims, completeness }
  })

  return { perfumes, vectors, idf }
}

function axisDims(accords: string[]): [number, number] | null {
  const fw: number[] = []
  const cs: number[] = []
  for (const a of accords) {
    const f = (AXIS_LOADINGS.freshWarm as Record<string, number>)[a]
    const c = (AXIS_LOADINGS.cleanSensual as Record<string, number>)[a]
    if (f !== undefined) fw.push(f)
    if (c !== undefined) cs.push(c)
  }
  if (fw.length === 0 || cs.length === 0) return null
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
  return [mean(fw), mean(cs)]
}
