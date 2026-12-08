import { dedupeNotes, normalizeNote } from './normalize'
import { mapPosition, type MapAxis, type MapPosition, type WeightedAccord } from './projection'

export interface SharedAccord {
  name: string
  a: number | null
  b: number | null
}

export interface AccordSplit {
  /** in both, strongest-in-both first */
  shared: SharedAccord[]
  /** only in A or only in B, strongest first */
  onlyA: WeightedAccord[]
  onlyB: WeightedAccord[]
}

const strengthOf = (accord: WeightedAccord) => accord.strength ?? 0

/** Which accords two perfumes share and which belong to one of them only. */
export function compareAccords(
  a: readonly WeightedAccord[],
  b: readonly WeightedAccord[],
): AccordSplit {
  const inB = new Map(b.map((accord) => [accord.name, accord]))
  const inA = new Set(a.map((accord) => accord.name))
  const shared: SharedAccord[] = []
  const onlyA: WeightedAccord[] = []
  for (const accord of a) {
    const match = inB.get(accord.name)
    if (match) shared.push({ name: accord.name, a: accord.strength, b: match.strength })
    else onlyA.push(accord)
  }
  const onlyB = b.filter((accord) => !inA.has(accord.name))
  const floor = (s: SharedAccord) => Math.min(s.a ?? 0, s.b ?? 0)
  return {
    shared: shared.sort((x, y) => floor(y) - floor(x)),
    onlyA: onlyA.sort((x, y) => strengthOf(y) - strengthOf(x)),
    onlyB: [...onlyB].sort((x, y) => strengthOf(y) - strengthOf(x)),
  }
}

export interface NoteSplit {
  /** A's display name, and B's when B spells the same material differently ("Rose" / "Turkish Rose") */
  shared: { name: string; nameInB: string }[]
  onlyA: string[]
  onlyB: string[]
}

/**
 * Notes matched on their canonical key (`normalizeNote`), so provenance
 * variants count as the same material. Display names are kept, in each
 * perfume's own order.
 */
export function compareNotes(a: readonly string[], b: readonly string[]): NoteSplit {
  const notesA = dedupeNotes(a)
  const notesB = dedupeNotes(b)
  const byKeyB = new Map(notesB.map((note) => [normalizeNote(note), note]))
  const keysA = new Set(notesA.map(normalizeNote))
  const shared: NoteSplit['shared'] = []
  const onlyA: string[] = []
  for (const note of notesA) {
    const inB = byKeyB.get(normalizeNote(note))
    if (inB) shared.push({ name: note, nameInB: inB })
    else onlyA.push(note)
  }
  return { shared, onlyA, onlyB: notesB.filter((note) => !keysA.has(normalizeNote(note))) }
}

export interface AxisDelta {
  axis: MapAxis
  a: number
  b: number
  /** b − a: positive when B sits further toward the axis's warm / skin-like end */
  delta: number
}

/** Both perfumes' map positions and how far apart they sit on each axis; null if either has none. */
export function axisDeltas(
  a: readonly WeightedAccord[],
  b: readonly WeightedAccord[],
): AxisDelta[] | null {
  const pa = mapPosition(a)
  const pb = mapPosition(b)
  if (!pa || !pb) return null
  const axes: MapAxis[] = ['freshWarm', 'cleanSensual']
  return axes.map((axis) => delta(axis, pa, pb))
}

function delta(axis: MapAxis, pa: MapPosition, pb: MapPosition): AxisDelta {
  return { axis, a: pa[axis], b: pb[axis], delta: pb[axis] - pa[axis] }
}
