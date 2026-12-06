// Normalization: turning free text (note names, accord names, perfume names) into
// stable tokens. This is a pure module — no I/O, no framework — so it can move
// into packages/domain later unchanged.

export type NoteLayer = 'top' | 'middle' | 'base';

/** Position weights from the plan: base defines the long wear, top vanishes fastest. */
export const POSITION_WEIGHTS: Record<NoteLayer, number> = {
  top: 0.5,
  middle: 0.8,
  base: 1.0,
};

/**
 * Conservative alias map: only single-concept variants, found by scanning the
 * actual data for near-duplicates (case/space/hyphen variants are ALREADY merged
 * by normalizeToken — these are genuine synonym spellings kept distinct by it).
 * clove/clover, peach/pear blossom, mandarin variants etc. were REJECTED: they
 * are different notes despite high string similarity.
 */
export const NOTE_ALIASES: Record<string, string> = {
  waterlily: 'water lily',
  sourmilk: 'sour milk',
  ambrox: 'ambroxan',
};

/**
 * Lowercase, strip diacritics (Lancôme -> lancome), drop everything that is not
 * an ASCII letter/digit, collapse whitespace. Without the diacritic strip,
 * accented words split at the accent ("Giò" -> "gi ") and never match queries
 * typed without accents.
 */
export function normalizeToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]+/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeNote(raw: string): string {
  const t = normalizeToken(raw);
  return rootNote(NOTE_ALIASES[t] ?? t);
}

/**
 * Root-matching: full merges only for clearly-same-concept variants, using the
 * actual data (spike probe): "Florentine Iris Absolute" must match plain "iris".
 * 1. strip harvest/marketing suffixes: absolute, absolu, extract, essence, accord, oil
 * 2. drop one leading provenance word (bulgarian rose -> rose) — provenance
 *    words, never scent words (white/black/tropical stay distinct)
 */
const NOTE_SUFFIXES = ['absolute', 'absolu', 'extract', 'essence', 'accord', 'essential', 'oil'];
const NOTE_PREFIXES = new Set([
  'florentine', 'turkish', 'damask', 'damascena', 'bulgarian', 'egyptian', 'moroccan',
  'french', 'spanish', 'italian', 'indian', 'ecuadorian', 'sri', 'lankan', 'madagascan',
  'madagascar', 'haitian', 'java', 'javanese', 'american', 'australian', 'creole', 'virginia', 'virginian',
]);

export function rootNote(note: string): string {
  let out = note;
  // strip suffix chains (e.g. "sandalwood essential oil" -> "sandalwood")
  let stripped = true;
  while (stripped) {
    stripped = false;
    for (const suf of NOTE_SUFFIXES) {
      const re = new RegExp(` ${suf}$`);
      if (re.test(out)) {
        out = out.replace(re, '');
        stripped = true;
        break;
      }
    }
  }
  const toks = out.split(' ');
  if (toks.length > 1 && NOTE_PREFIXES.has(toks[0]!)) toks.shift();
  out = toks.join(' ');
  // "irises" -> "iris" for the one classic plural-trap; everything else stays untouched
  if (out === 'irises') out = 'iris';
  return out;
}

/** A notes/accords cell: comma-separated list, with "NA" meaning missing (not a note). */
export function splitList(cell: string | null | undefined): string[] {
  if (cell === null || cell === undefined) return [];
  const t = cell.trim();
  if (t === '' || isNA(t)) return [];
  return t.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
}

/** The CSV marks missing values with the literal string "NA". */
export function isNA(v: string): boolean {
  const t = v.toLowerCase();
  return t === 'na' || t === 'nan' || t === 'none' || t === 'null' || t === 'n/a' || t === '-' || t === '?';
}

export function cleanText(v: string | null | undefined): string | undefined {
  if (v === null || v === undefined) return undefined;
  const t = v.trim();
  return t === '' || isNA(t) ? undefined : t;
}