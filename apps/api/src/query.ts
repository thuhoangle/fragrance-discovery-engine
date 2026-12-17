import {
  ADJUST_DIRS,
  FILTER_KEYS,
  MAX_ADJUSTS,
  MAX_ANCHOR_LENGTH,
  MAX_FILTER_LENGTH,
  MAX_QUERY_TEXT,
  MAX_VIBES,
  parseQuery,
  runQuery,
  SEASONS,
  TIMES,
  type Adjust,
  type ParsedQuery,
  type QueryParse as TextParse,
  type PerfumeFilter,
  type QueryContext,
  type QueryRow,
} from '@fde/domain'
import type { Corpus } from './corpus'
import type { PerfumeSummary } from './perfumes'

export type QueryParse = { ok: true; query: ParsedQuery } | { ok: false; error: string }
type Part<T> = { ok: true; value: T } | { ok: false; error: string }

const fail = (error: string) => ({ ok: false, error }) as const
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const oneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value)

function shortText(value: unknown, field: string, max: number): Part<string> {
  if (typeof value !== 'string') return fail(`${field} must be a string`)
  const text = value.trim()
  if (text === '' || text.length > max) return fail(`${field} must be 1 to ${max} characters`)
  return { ok: true, value: text }
}

function parseAdjust(raw: unknown): Part<Adjust[]> {
  if (raw === undefined) return { ok: true, value: [] }
  if (!Array.isArray(raw) || raw.length > MAX_ADJUSTS) {
    return fail(`adjust must be a list of at most ${MAX_ADJUSTS}`)
  }
  const out: Adjust[] = []
  for (const item of raw) {
    if (!isRecord(item) || !oneOf(ADJUST_DIRS, item['dir'])) {
      return fail('each adjust needs dir "more" or "less"')
    }
    const accord = shortText(item['accord'], 'adjust accord', MAX_FILTER_LENGTH)
    if (!accord.ok) return accord
    if (out.some((a) => a.accord === accord.value)) {
      return fail(`accord listed twice in adjust: ${accord.value}`)
    }
    out.push({ accord: accord.value, dir: item['dir'] })
  }
  return { ok: true, value: out }
}

function parseContext(raw: unknown): Part<QueryContext | undefined> {
  if (raw === undefined) return { ok: true, value: undefined }
  if (!isRecord(raw)) return fail('context must be an object')
  const { season, time } = raw
  if (season !== undefined && !oneOf(SEASONS, season)) return fail(`unknown season: ${String(season)}`)
  if (time !== undefined && !oneOf(TIMES, time)) return fail(`unknown time: ${String(time)}`)
  return { ok: true, value: { ...(season && { season }), ...(time && { time }) } }
}

function parseFilters(raw: unknown): Part<PerfumeFilter> {
  if (raw === undefined) return { ok: true, value: {} }
  if (!isRecord(raw)) return fail('filters must be an object')
  const filter: PerfumeFilter = {}
  for (const key of FILTER_KEYS) {
    if (raw[key] === undefined) continue
    const value = shortText(raw[key], `filters.${key}`, MAX_FILTER_LENGTH)
    if (!value.ok) return value
    filter[key] = value.value
  }
  return { ok: true, value: filter }
}

function parseVibes(raw: unknown): Part<string[]> {
  if (raw === undefined) return { ok: true, value: [] }
  if (!Array.isArray(raw) || raw.length > MAX_VIBES) {
    return fail(`vibes must be a list of at most ${MAX_VIBES}`)
  }
  const out: string[] = []
  for (const item of raw) {
    const vibe = shortText(item, 'vibe', MAX_FILTER_LENGTH)
    if (!vibe.ok) return vibe
    out.push(vibe.value)
  }
  return { ok: true, value: out }
}

/** A `POST /api/search` body → a ParsedQuery; every field is optional and checked by hand. */
export function parseQueryBody(body: unknown): QueryParse {
  if (!isRecord(body)) return fail('body must be a JSON object')
  const anchor =
    body['anchor'] === undefined ? undefined : shortText(body['anchor'], 'anchor', MAX_ANCHOR_LENGTH)
  if (anchor && !anchor.ok) return anchor
  const adjust = parseAdjust(body['adjust'])
  if (!adjust.ok) return adjust
  const context = parseContext(body['context'])
  if (!context.ok) return context
  const filters = parseFilters(body['filters'])
  if (!filters.ok) return filters
  const vibes = parseVibes(body['vibes'])
  if (!vibes.ok) return vibes
  return {
    ok: true,
    query: {
      ...(anchor && { anchor: anchor.value }),
      adjust: adjust.value,
      ...(context.value && { context: context.value }),
      filters: filters.value,
      vibes: vibes.value,
    },
  }
}

function summaryOf(corpus: Corpus, slug: string): PerfumeSummary | null {
  const detail = corpus.detailBySlug.get(slug)
  if (!detail) return null
  const { name, brand, concentration, releaseYear, family } = detail
  return { slug, name, brand, concentration, releaseYear, family }
}

/** A card summary plus the accords the engine scored, so the UI can offer "more/less" chips. */
function cardOf(corpus: Corpus, slug: string) {
  const summary = summaryOf(corpus, slug)
  const vector = corpus.vectorBySlug.get(slug)
  return summary && vector ? { ...summary, accords: Object.keys(vector.accords) } : null
}

function withCards<T extends { slug: string }>(corpus: Corpus, rows: T[]) {
  return rows.flatMap((row) => {
    const card = cardOf(corpus, row.slug)
    return card ? [{ ...card, ...row }] : []
  })
}

export type QueryResponse = ReturnType<typeof queryFor>

/** The engine's result with cards for the anchor, the rows and any anchor choices. */
export function queryFor(corpus: Corpus, query: ParsedQuery) {
  const result = runQuery(query, {
    vectors: corpus.dataset.vectors,
    vectorBySlug: corpus.vectorBySlug,
    nameIndex: corpus.nameIndex,
  })
  if (result.status === 'ok') {
    return {
      ...result,
      anchor: result.anchor === null ? null : cardOf(corpus, result.anchor),
      rows: withCards<QueryRow>(corpus, result.rows),
    }
  }
  if (result.status === 'pick-anchor') {
    return { ...result, choices: withCards(corpus, result.choices) }
  }
  return result
}

/** `?q=` for the free-text parser: 1 to MAX_QUERY_TEXT characters once trimmed. */
export function parseTextParam(q: string | undefined): Part<string> {
  return shortText(q ?? '', 'q', MAX_QUERY_TEXT)
}

/** Free text → the typed query it reads as, plus the words it could not use. */
export function textParseFor(corpus: Corpus, text: string): TextParse {
  return parseQuery(text, corpus.vocab, corpus.nameIndex)
}
