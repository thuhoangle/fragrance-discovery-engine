// Rule-based parser: free text → ParsedQuery. Every accord, note, family and
// concentration it emits comes from the corpus vocabulary, and the anchor is a
// slug the name search returned or the user's own words, never an invented id.

import { NOTE_ACCORD_MAP } from './accords'
import { facetsOf } from './filters'
import { normalizeNote, normalizeToken } from './normalize'
import {
  MAX_ADJUSTS,
  MAX_VIBES,
  type Adjust,
  type AdjustDir,
  type ParsedQuery,
  type Season,
  type TimeOfDay,
} from './query'
import { nameWords, searchNames, type NameIndex } from './search'
import type { FeatureVector } from './types'
import { VIBE_ACCORDS } from './vibes'

export interface QueryVocab {
  accords: ReadonlySet<string>
  /** canonical note keys, as normalizeNote returns them */
  notes: ReadonlySet<string>
  families: ReadonlySet<string>
  /** canonical concentration key ('edp') → this corpus's spelling ('EDP' or 'Eau de Parfum') */
  concentrations: ReadonlyMap<string, string>
}

export interface QueryParse {
  query: ParsedQuery
  /** the user's words the parser could not use, in the order typed */
  ignored: string[]
}

type Term =
  | { kind: 'stop' }
  | { kind: 'boundary' }
  | { kind: 'trigger' }
  | { kind: 'dir'; dir: AdjustDir }
  | { kind: 'season'; season: Season }
  | { kind: 'time'; time: TimeOfDay }
  | { kind: 'concentration'; key: string }
  | { kind: 'accord'; accord: string }
  | { kind: 'family'; family: string }
  | { kind: 'note'; note: string }
  | { kind: 'vibe'; vibe: string }

interface Segment {
  words: string[]
  term: Term | null
  used: boolean
}

/** the longest free text the parser accepts */
export const MAX_QUERY_TEXT = 200
const PUNCTUATION = /[,;.!?]+/
const MAX_PHRASE = 3
const MAX_ANCHOR_WORDS = 6

const CONCENTRATION_ALIASES: Record<string, string> = {
  edp: 'edp',
  'eau de parfum': 'edp',
  edt: 'edt',
  'eau de toilette': 'edt',
  edc: 'cologne',
  cologne: 'cologne',
  'eau de cologne': 'cologne',
  parfum: 'parfum',
  'pure parfum': 'parfum',
  extrait: 'extrait',
  'extrait de parfum': 'extrait',
  elixir: 'elixir',
}

/** Everyday words for an accord; the first candidate this corpus knows wins. */
const ACCORD_ALIASES: Record<string, readonly string[]> = {
  smoke: ['smoky'],
  smokey: ['smoky'],
  wood: ['woody'],
  woods: ['woody'],
  woodsy: ['woody'],
  fruit: ['fruity'],
  fruits: ['fruity'],
  sweet: ['sweet', 'gourmand'],
  sweetness: ['sweet', 'gourmand'],
  sugary: ['sweet', 'gourmand'],
  flower: ['floral'],
  flowers: ['floral'],
  flowery: ['floral'],
  florals: ['floral'],
  citrusy: ['citrus'],
  marine: ['aquatic'],
  ocean: ['aquatic'],
  oceanic: ['aquatic'],
  watery: ['aquatic'],
  powder: ['powdery'],
  spice: ['spicy'],
  musky: ['animal'],
  cream: ['creamy'],
  resin: ['resinous'],
}

const STOP_WORDS = (
  'a an the some something one i im want need looking me my please which is it its ' +
  'smells smell smelling scent scents perfume perfumes fragrance fragrances to of on out ' +
  't s too so very much bit little slightly really just also kind sort any as'
).split(' ')

const STATIC_TERMS: Record<string, Term> = {
  ...wordsTo(['like', 'similar to', 'dupe of', 'dupe for', 'alternative to', 'close to'], {
    kind: 'trigger',
  }),
  ...wordsTo(['but', 'for', 'with', 'and', 'or', 'in', 'that', 'at'], { kind: 'boundary' }),
  ...wordsTo(
    ['less', 'fewer', 'without', 'no', 'not', 'minus', 'avoid', 'isn', 'aren', 'nothing'],
    { kind: 'dir', dir: 'less' },
  ),
  ...wordsTo(['more', 'extra', 'plus'], { kind: 'dir', dir: 'more' }),
  ...wordsTo(['summer', 'summery', 'hot', 'humid', 'beach'], { kind: 'season', season: 'summer' }),
  ...wordsTo(['winter', 'cold', 'chilly', 'snow'], { kind: 'season', season: 'winter' }),
  ...wordsTo(['spring', 'springtime'], { kind: 'season', season: 'spring' }),
  ...wordsTo(['autumn', 'fall'], { kind: 'season', season: 'autumn' }),
  ...wordsTo(['day', 'days', 'daytime', 'morning', 'mornings', 'afternoon'], {
    kind: 'time',
    time: 'day',
  }),
  ...wordsTo(['night', 'nights', 'nighttime', 'evening', 'evenings', 'date night', 'clubbing'], {
    kind: 'time',
    time: 'night',
  }),
  ...Object.fromEntries(
    Object.entries(CONCENTRATION_ALIASES).map(([alias, key]) => [
      alias,
      { kind: 'concentration', key },
    ]),
  ),
  ...wordsTo(STOP_WORDS, { kind: 'stop' }),
}

function wordsTo(words: readonly string[], term: Term): Record<string, Term> {
  return Object.fromEntries(words.map((word) => [word, term]))
}

export function canonicalConcentration(value: string): string | undefined {
  return CONCENTRATION_ALIASES[normalizeToken(value)]
}

/** The words this corpus can answer for; build once per corpus load. */
export function queryVocab(vectors: readonly FeatureVector[]): QueryVocab {
  const facets = facetsOf(vectors)
  const concentrations = new Map<string, string>()
  for (const { value } of facets.concentrations) {
    const key = canonicalConcentration(value)
    if (key && !concentrations.has(key)) concentrations.set(key, value)
  }
  return {
    accords: new Set(facets.accords.map((f) => f.value)),
    notes: new Set(facets.notes.map((f) => f.value)),
    families: new Set(facets.families.map((f) => f.value)),
    concentrations,
  }
}

function vocabTerm(phrase: string, vocab: QueryVocab): Term | null {
  if (vocab.accords.has(phrase)) return { kind: 'accord', accord: phrase }
  const alias = ACCORD_ALIASES[phrase]?.find((accord) => vocab.accords.has(accord))
  if (alias) return { kind: 'accord', accord: alias }
  if (vocab.families.has(phrase)) return { kind: 'family', family: phrase }
  const note = normalizeNote(phrase)
  if (vocab.notes.has(note)) return { kind: 'note', note }
  return Object.hasOwn(VIBE_ACCORDS, phrase) ? { kind: 'vibe', vibe: phrase } : null
}

function lookup(phrase: string, vocab: QueryVocab): Term | null {
  return STATIC_TERMS[phrase] ?? vocabTerm(phrase, vocab)
}

/** Words grouped into the longest known phrases; an unknown word is its own segment. */
function segment(text: string, vocab: QueryVocab): Segment[] {
  const out: Segment[] = []
  text.split(PUNCTUATION).forEach((part, index) => {
    if (index > 0) out.push({ words: [], term: { kind: 'boundary' }, used: false })
    const words = normalizeToken(part).split(' ').filter((w) => w !== '')
    let i = 0
    while (i < words.length) {
      let found: Segment | null = null
      for (let len = Math.min(MAX_PHRASE, words.length - i); len > 0 && !found; len--) {
        const term = lookup(words.slice(i, i + len).join(' '), vocab)
        if (term) found = { words: words.slice(i, i + len), term, used: false }
      }
      const next = found ?? { words: [words[i] ?? ''], term: null, used: false }
      out.push(next)
      i += next.words.length
    }
  })
  return out
}

const spanText = (segments: readonly Segment[]) => segments.flatMap((s) => s.words).join(' ')

/** name-index scans one parse may make; each scans the whole corpus */
export const MAX_NAME_LOOKUPS = 80

/** A confident name match for a span, or null. */
type NameLookup = (segments: readonly Segment[]) => string | null

/**
 * Confident matches, memoised per span and capped at MAX_NAME_LOOKUPS, so a long
 * query of tiny words cannot make hundreds of corpus scans. A span made only of
 * vocabulary words ("woody") counts only when it is the perfume's whole name
 * ("oud wood"), never a near-miss.
 */
function nameLookup(index: NameIndex): NameLookup {
  const seen = new Map<string, string | null>()
  return (segments) => {
    const text = spanText(segments)
    const cached = seen.get(text)
    if (cached !== undefined) return cached
    if (seen.size >= MAX_NAME_LOOKUPS) return null
    const search = searchNames(index, text, { limit: 2 })
    let slug = search.confident ? (search.matches[0]?.slug ?? null) : null
    if (slug && !segments.some((s) => s.term === null)) {
      const entry = index.find((item) => item.entry.slug === slug)?.entry
      if (!entry || nameWords(entry.name).join(' ') !== nameWords(text).join(' ')) slug = null
    }
    seen.set(text, slug)
    return slug
  }
}

/** A comma ends a name; "no", "in" or "for" may sit inside one ("Chanel No 5"). */
const inName = (s: Segment) => s.words.length > 0 && s.term?.kind !== 'trigger'
/** ...but a name never starts or ends on such a word. */
const isEdge = (s: Segment | undefined) =>
  s?.term?.kind === 'stop' || s?.term?.kind === 'boundary' || s?.term?.kind === 'dir'

function claim(span: readonly Segment[]) {
  for (const s of span) s.used = true
}

const wordsOf = (segment: Segment | undefined) => nameWords(segment?.words.join(' ') ?? '')

/**
 * The matched span cut back to the shortest prefix that holds every word of the
 * perfume's name, plus a brand typed after it ("aventus by creed"), so a trailing
 * "for autumn" goes back to the scan instead of into the name. A typo'd name keeps
 * the whole span.
 */
function tighten(span: readonly Segment[], slug: string, index: NameIndex): readonly Segment[] {
  const entry = index.find((item) => item.entry.slug === slug)?.entry
  if (!entry) return span
  const need = new Set(nameWords(entry.name))
  const have = new Set<string>()
  let len = 0
  while (len < span.length && ![...need].every((word) => have.has(word))) {
    for (const word of wordsOf(span[len])) have.add(word)
    len++
  }
  if (![...need].every((word) => have.has(word))) return span
  const brand = new Set(nameWords(entry.brand))
  let end = len
  for (let i = len; i < span.length; i++) {
    const words = wordsOf(span[i])
    if (!words.every((word) => brand.has(word))) break
    if (words.length > 0) end = i + 1
  }
  return span.slice(0, end)
}

/**
 * "like X": the longest confident prefix of X. Otherwise X itself, so the user
 * picks, but only when X starts with a word the vocabulary does not know.
 */
function triggerAnchor(
  segments: Segment[],
  lookup: NameLookup,
  index: NameIndex,
): string | undefined {
  const at = segments.findIndex((s) => s.term?.kind === 'trigger')
  if (at < 0) return undefined
  segments[at]!.used = true
  let end = at + 1
  while (end < segments.length && inName(segments[end]!) && end - at <= MAX_ANCHOR_WORDS) end++
  const span = segments.slice(at + 1, end)
  for (let len = span.length; len > 0; len--) {
    if (isEdge(span[len - 1])) continue
    const slug = lookup(span.slice(0, len))
    if (slug) {
      claim(tighten(span.slice(0, len), slug, index))
      return slug
    }
  }
  if (span[0]?.term !== null) return undefined
  // Only the leading unknown words are the name; known words after it ("summer") still apply.
  let nameEnd = 0
  for (let i = 0; i < span.length; i++) {
    const kind = span[i]?.term?.kind
    if (kind === undefined) nameEnd = i + 1
    else if (kind !== 'stop') break
  }
  claim(span.slice(0, nameEnd))
  return spanText(span.slice(0, nameEnd))
}

/** A name typed without "like": the longest run of free words that confidently names a perfume. */
function bareAnchor(segments: Segment[], lookup: NameLookup, index: NameIndex): string | undefined {
  const free = (s: Segment) => !s.used && inName(s)
  for (let len = Math.min(MAX_ANCHOR_WORDS, segments.length); len > 0; len--) {
    for (let start = 0; start + len <= segments.length; start++) {
      const span = segments.slice(start, start + len)
      if (isEdge(span[0]) || isEdge(span.at(-1)) || !span.every(free)) continue
      const slug = lookup(span)
      if (slug) {
        claim(tighten(span, slug, index))
        return slug
      }
    }
  }
  return undefined
}

/** a note must carry an accord at least this strongly before it stands in for it */
export const NOTE_ACCORD_FLOOR = 0.6

/**
 * What "less oud" or "more oud" becomes when oud is a note, not an accord the
 * engine can push on: its strongest accord in this corpus ("less woody"), which
 * the chips then show. A note with no strong accord sends the word to "didn't
 * understand" rather than a loose guess.
 */
export function noteAdjusts(note: string, dir: AdjustDir, vocab: QueryVocab): Adjust[] {
  const best = (NOTE_ACCORD_MAP[note] ?? [])
    .filter(({ accord, weight }) => weight >= NOTE_ACCORD_FLOOR && vocab.accords.has(accord))
    .sort((a, b) => b.weight - a.weight)[0]
  return best ? [{ accord: best.accord, dir }] : []
}

interface Draft {
  adjust: Adjust[]
  vibes: string[]
  season?: Season
  time?: TimeOfDay
  filters: ParsedQuery['filters']
  ignored: string[]
}

/** False when the adjustment can't be kept: cap hit, or the accord already points the other way. */
function addAdjust(draft: Draft, adjust: Adjust): boolean {
  const existing = draft.adjust.find((a) => a.accord === adjust.accord)
  if (existing) return existing.dir === adjust.dir
  if (draft.adjust.length >= MAX_ADJUSTS) return false
  draft.adjust.push(adjust)
  return true
}

/** Fills an empty slot; false when it already holds a different value. */
function setOnce<T>(current: T | undefined, value: T, set: (v: T) => void): boolean {
  if (current === undefined) set(value)
  return current === undefined || current === value
}

/** Applies one known term; false when the term means nothing in this position. */
function apply(term: Term, dir: AdjustDir | null, draft: Draft, vocab: QueryVocab): boolean {
  switch (term.kind) {
    case 'season':
      return setOnce(draft.season, term.season, (v) => (draft.season = v))
    case 'time':
      return setOnce(draft.time, term.time, (v) => (draft.time = v))
    case 'concentration': {
      const value = vocab.concentrations.get(term.key)
      if (!value) return false
      return setOnce(draft.filters.concentration, value, (v) => (draft.filters.concentration = v))
    }
    case 'accord':
      return addAdjust(draft, { accord: term.accord, dir: dir ?? 'more' })
    case 'family':
      if (dir === 'less' || draft.filters.family) return false
      draft.filters.family = term.family
      return true
    case 'note':
      return applyNote(term.note, dir, draft, vocab)
    case 'vibe':
      return applyVibe(term.vibe, dir, draft)
    default:
      return true
  }
}

/** A vibe only adds; "less mysterious" is reported, not guessed. */
function applyVibe(vibe: string, dir: AdjustDir | null, draft: Draft): boolean {
  if (dir === 'less') return false
  if (draft.vibes.includes(vibe)) return true
  if (draft.vibes.length >= MAX_VIBES) return false
  draft.vibes.push(vibe)
  return true
}

function applyNote(note: string, dir: AdjustDir | null, draft: Draft, vocab: QueryVocab) {
  if (dir !== 'less' && !draft.filters.note) {
    draft.filters.note = note
    return true
  }
  const adjusts = noteAdjusts(note, dir ?? 'more', vocab)
  return adjusts.length > 0 && adjusts.every((adjust) => addAdjust(draft, adjust))
}

/** Left to right; a "less"/"more" carries over "and"/"or" to the next words. */
function scan(segments: readonly Segment[], draft: Draft, vocab: QueryVocab) {
  let dir: AdjustDir | null = null
  for (const s of segments) {
    if (s.used) continue
    const term = s.term
    if (term?.kind === 'dir') dir = term.dir
    else if (term?.kind === 'boundary') {
      const joins = s.words.length > 0 && s.words.every((w) => w === 'and' || w === 'or')
      if (!joins) dir = null
    } else if (term === null || !apply(term, dir, draft, vocab)) {
      draft.ignored.push(...s.words)
      dir = null
    }
  }
}

/** Free text → a ParsedQuery the engine can run, plus the words it could not use. */
export function parseQuery(text: string, vocab: QueryVocab, index: NameIndex): QueryParse {
  const segments = segment(text, vocab)
  const lookup = nameLookup(index)
  const anchor = triggerAnchor(segments, lookup, index) ?? bareAnchor(segments, lookup, index)
  const draft: Draft = { adjust: [], vibes: [], filters: {}, ignored: [] }
  scan(segments, draft, vocab)
  const context = {
    ...(draft.season && { season: draft.season }),
    ...(draft.time && { time: draft.time }),
  }
  return {
    query: {
      ...(anchor && { anchor }),
      adjust: draft.adjust,
      ...(Object.keys(context).length > 0 && { context }),
      filters: draft.filters,
      vibes: draft.vibes,
    },
    ignored: [...new Set(draft.ignored)],
  }
}
