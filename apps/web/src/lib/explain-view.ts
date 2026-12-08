import { DIM_AXES, type MatchExplanation, type TraitDiff, type TraitKind } from '@fde/domain'

export interface ShareChip {
  key: string
  label: string
  percent: number
}

export interface DimBar {
  key: string
  low: string
  high: string
  /** e.g. 'warmer +0.40' */
  text: string
  /** −100..100: share of one axis unit, signed toward `high` */
  percent: number
}

export interface DiffChip {
  key: string
  text: string
  title: string
}

function traitLabel(kind: TraitKind, name: string): string {
  return kind === 'accord' ? `${name} accord` : name
}

/** Shared notes with their share of the match; a note that rounds to 0% says nothing. */
export function noteShareChips(e: MatchExplanation): ShareChip[] {
  return e.shares.notes
    .map((n) => ({ key: n.name, label: n.name, percent: Math.round(n.share * 100) }))
    .filter((chip) => chip.percent > 0)
}

export function accordChips(e: MatchExplanation): string[] {
  return e.shares.accords.map((name) => traitLabel('accord', name))
}

/** e.g. 'shared notes 22% · shared accords 45% of the match'; null when nothing is shared. */
export function sharedSummary(e: MatchExplanation): string | null {
  const parts: string[] = []
  const notes = Math.round(e.shares.noteShare * 100)
  const accords = Math.round(e.shares.accordShare * 100)
  if (notes > 0) parts.push(`shared notes ${notes}%`)
  if (accords > 0) parts.push(`shared accords ${accords}%`)
  return parts.length > 0 ? `${parts.join(' · ')} of the match` : null
}

export function dimBars(e: MatchExplanation): DimBar[] {
  return e.differs.dims.map((d) => {
    const axis = DIM_AXES[d.axis]
    const sign = d.delta > 0 ? '+' : '−'
    return {
      key: d.axis,
      low: axis.low,
      high: axis.high,
      text: `${d.label} ${sign}${Math.abs(d.delta).toFixed(2)}`,
      percent: Math.max(-100, Math.min(100, Math.round(d.delta * 100))),
    }
  })
}

function diffChip(sign: '+' | '−', verb: string, t: TraitDiff): DiffChip {
  const label = traitLabel(t.kind, t.name)
  return { key: `${sign}${t.kind}:${t.name}`, text: `${sign} ${label}`, title: `${verb} ${label}` }
}

export function diffChips(e: MatchExplanation): DiffChip[] {
  return [
    ...e.differs.adds.map((t) => diffChip('+', 'adds', t)),
    ...e.differs.lacks.map((t) => diffChip('−', 'lacks', t)),
  ]
}

/** One line per data gap, naming whose data is thin. */
export function dataNoteLines(
  e: MatchExplanation,
  names: { base: string; candidate: string },
): string[] {
  return e.dataNotes.map((note) => {
    const who = names[note.side]
    switch (note.reason) {
      case 'no-notes':
        return `${who}: no notes listed`
      case 'few-notes':
        return `${who}: only ${note.noteCount} note${note.noteCount === 1 ? '' : 's'} listed`
      case 'no-accords':
        return `${who}: no accord data`
    }
  })
}
