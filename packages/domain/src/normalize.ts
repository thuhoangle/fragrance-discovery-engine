/**
 * Normalization helpers. Pure functions — no I/O — ported verbatim from the
 * spike (`spike/src/normalize.ts`) so the domain stays the single shared source.
 */

export type NoteLayer = 'top' | 'middle' | 'base'

/** Position weights from the plan: base defines the long wear, top vanishes fastest. */
export const POSITION_WEIGHTS: Record<NoteLayer, number> = {
  top: 0.5,
  middle: 0.8,
  base: 1.0,
}

/** Conservative alias map: only single-concept variants (see spike for the audit). */
export const NOTE_ALIASES: Record<string, string> = {
  waterlily: 'water lily',
  sourmilk: 'sour milk',
  ambrox: 'ambroxan',
}

/**
 * Lowercase, strip diacritics, drop non [a-z0-9], collapse whitespace.
 * Without the diacritic strip, accented words split at the accent.
 */
export function normalizeToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]+/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function normalizeNote(raw: string): string {
  const t = normalizeToken(raw)
  return rootNote(NOTE_ALIASES[t] ?? t)
}

/**
 * Dedupe a perfume's notes, keeping the FIRST display form and ordering.
 * Dedupe happens on the canonical key (`normalizeNote`), so a within-perfume
 * repeat ("Oud, Oud") collapses, and so does a provenance variant of the same
 * material ("Rose" + "Turkish Rose"). Token-based keys only — never substring
 * matching, which would merge Rosemary into Rose or Pineapple into Apple.
 */
export function dedupeNotes(notes: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const n of notes) {
    const key = normalizeNote(n)
    if (key && !seen.has(key)) {
      seen.add(key)
      out.push(n)
    }
  }
  return out
}

const NOTE_SUFFIXES = ['absolute', 'absolu', 'extract', 'essence', 'accord', 'essential', 'oil']
const NOTE_PREFIXES = new Set([
  'florentine', 'turkish', 'damask', 'damascena', 'bulgarian', 'egyptian', 'moroccan',
  'french', 'spanish', 'italian', 'indian', 'ecuadorian', 'sri', 'lankan', 'madagascan',
  'madagascar', 'haitian', 'java', 'javanese', 'american', 'australian', 'creole', 'virginia', 'virginian',
])

/** Root-matching: full merges only for clearly-same-concept variants. */
export function rootNote(note: string): string {
  let out = note
  let stripped = true
  while (stripped) {
    stripped = false
    for (const suf of NOTE_SUFFIXES) {
      const re = new RegExp(` ${suf}$`)
      if (re.test(out)) {
        out = out.replace(re, '')
        stripped = true
        break
      }
    }
  }
  const toks = out.split(' ')
  if (toks.length > 1 && toks[0] !== undefined && NOTE_PREFIXES.has(toks[0])) toks.shift()
  out = toks.join(' ')
  if (out === 'irises') out = 'iris'
  return out
}
