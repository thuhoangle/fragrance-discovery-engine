// The typed query engine: "like X, but less Y, for summer days" as data. The
// target is vector arithmetic on the anchor's feature vector, ranked with the
// same similarity and explained with the same explainMatch as the similar list.

import { explainMatch, type MatchExplanation } from './explain'
import { filterPredicate, type PerfumeFilter } from './filters'
import { searchNames, type NameIndex, type NameMatch } from './search'
import { similarity } from './similarity'
import type { FeatureVector } from './types'
import { VIBE_ACCORDS } from './vibes'

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]
export const TIMES = ['day', 'night'] as const
export type TimeOfDay = (typeof TIMES)[number]
export const ADJUST_DIRS = ['more', 'less'] as const
export type AdjustDir = (typeof ADJUST_DIRS)[number]

export interface Adjust {
  accord: string
  dir: AdjustDir
}

export interface QueryContext {
  season?: Season
  time?: TimeOfDay
}

export interface ParsedQuery {
  /** a slug, or a name for the name search to resolve */
  anchor?: string
  adjust: Adjust[]
  context?: QueryContext
  filters: PerfumeFilter
  /** mood words from VIBE_ACCORDS; each adds "more" for its accords this corpus has */
  vibes: string[]
}

export const QUERY_LIMIT = 20
export const MAX_ADJUSTS = 8
export const MAX_VIBES = 8
export const MAX_ANCHOR_LENGTH = 100
export const ANCHOR_CHOICES = 5

/** Where each context pulls the fresh↔warm axis: hot daytime fresher, winter nights warmer. */
export const SEASON_WARMTH: Record<Season, number> = {
  spring: -0.3,
  summer: -0.7,
  autumn: 0.3,
  winter: 0.7,
}
export const TIME_WARMTH: Record<TimeOfDay, number> = { day: -0.3, night: 0.3 }

export interface AdjustLine extends Adjust {
  /** the candidate carries the accord ("more") or does not ("less") */
  met: boolean
}

export interface QueryRow {
  slug: string
  score: number
  /** against the anchor; absent when the query has no anchor */
  explanation?: MatchExplanation
  adjusted: AdjustLine[]
}

export interface VibeMatch {
  vibe: string
  /** the vibe's accords it pushed: in this corpus and not adjusted by hand */
  accords: string[]
}

export interface QueryCorpus {
  vectors: readonly FeatureVector[]
  vectorBySlug: ReadonlyMap<string, FeatureVector>
  nameIndex: NameIndex
}

export type QueryResult =
  | {
      status: 'ok'
      anchor: string | null
      rows: QueryRow[]
      /** perfumes that passed the filters, before the limit */
      candidates: number
      vibes: VibeMatch[]
      unsupported: string[]
    }
  | { status: 'pick-anchor'; anchor: string; choices: NameMatch[] }
  | { status: 'anchor-not-found'; anchor: string }
  | { status: 'empty' }

type AnchorResolution =
  | { kind: 'none' }
  | { kind: 'found'; vector: FeatureVector }
  | { kind: 'pick'; choices: NameMatch[] }
  | { kind: 'missing' }

/** A slug wins outright, so picking one of the offered choices never asks again. */
function resolveAnchor(anchor: string | undefined, corpus: QueryCorpus): AnchorResolution {
  if (anchor === undefined || anchor.trim() === '') return { kind: 'none' }
  const bySlug = corpus.vectorBySlug.get(anchor)
  if (bySlug) return { kind: 'found', vector: bySlug }
  const search = searchNames(corpus.nameIndex, anchor, { limit: ANCHOR_CHOICES })
  const top = search.matches[0]
  if (!top) return { kind: 'missing' }
  const vector = search.confident ? corpus.vectorBySlug.get(top.slug) : undefined
  return vector ? { kind: 'found', vector } : { kind: 'pick', choices: search.matches }
}

/**
 * One accord weight after an adjustment. Cosine ignores scale, so "less" must go
 * negative to push away perfumes that carry the accord; deleting it would only
 * stop rewarding them.
 */
export function adjustWeight(current: number | undefined, dir: AdjustDir): number {
  return dir === 'more' ? Math.max(current ?? 0, 0) + 1 : -1
}

function contextWarmth(context: QueryContext | undefined): number | null {
  if (!context?.season && !context?.time) return null
  const season = context.season ? SEASON_WARMTH[context.season] : 0
  const time = context.time ? TIME_WARMTH[context.time] : 0
  return Math.max(-1, Math.min(1, season + time))
}

/** The anchor's vector (or an empty one) with the adjustments and context applied. */
function buildTarget(
  anchor: FeatureVector | null,
  adjust: readonly Adjust[],
  warmth: number | null,
): FeatureVector {
  const accords = { ...anchor?.accords }
  for (const { accord, dir } of adjust) accords[accord] = adjustWeight(accords[accord], dir)
  const base = anchor?.dims ?? null
  const dims: [number, number] | null =
    warmth === null ? base : [warmth, base ? base[1] : 0]
  return {
    perfume: {
      id: 'query',
      brand: '',
      name: anchor ? anchor.perfume.name : 'Your search',
      notes: { top: [], middle: [], base: [] },
      accords: [],
    },
    accords,
    notes: { ...anchor?.notes },
    family: anchor?.family,
    dims,
    completeness: 1,
  }
}

function hasSignal(anchor: FeatureVector | null, query: ParsedQuery, warmth: number | null) {
  return anchor !== null || warmth !== null || query.adjust.some((a) => a.dir === 'more')
}

function rankTarget(
  target: FeatureVector,
  anchor: FeatureVector | null,
  query: ParsedQuery,
  corpus: QueryCorpus,
): { rows: QueryRow[]; candidates: number } {
  const keep = filterPredicate(query.filters)
  const pool = corpus.vectors.filter(
    (v) => v.perfume.id !== anchor?.perfume.id && keep(v),
  )
  const rows = pool
    .map((vector) => ({ vector, score: similarity(target, vector).score }))
    .sort((a, b) => b.score - a.score || a.vector.perfume.id.localeCompare(b.vector.perfume.id))
    .slice(0, QUERY_LIMIT)
    .map(({ vector, score }): QueryRow => ({
      slug: vector.perfume.id,
      score,
      ...(anchor && { explanation: explainMatch(anchor, vector) }),
      adjusted: query.adjust.map(({ accord, dir }) => {
        const has = Object.hasOwn(vector.accords, accord)
        return { accord, dir, met: dir === 'more' ? has : !has }
      }),
    }))
  return { rows, candidates: pool.length }
}

function knownAccords(corpus: QueryCorpus): Set<string> {
  return new Set(corpus.vectors.flatMap((v) => Object.keys(v.accords)))
}

/**
 * Each vibe as the accords it pushes in this corpus. A vibe that is not in the
 * lexicon, or none of whose accords the corpus has, comes back unsupported.
 */
export function matchVibes(
  vibes: readonly string[],
  known: ReadonlySet<string>,
): { matched: VibeMatch[]; unsupported: string[] } {
  const matched: VibeMatch[] = []
  const unsupported: string[] = []
  for (const vibe of new Set(vibes)) {
    const targets = Object.hasOwn(VIBE_ACCORDS, vibe) ? (VIBE_ACCORDS[vibe] ?? []) : []
    const accords = targets.filter((accord) => known.has(accord))
    if (accords.length === 0) unsupported.push(vibe)
    else matched.push({ vibe, accords })
  }
  return { matched, unsupported }
}

/** Drop from each vibe the accords the user adjusted by hand: their direction wins. */
function withoutExplicit(matched: readonly VibeMatch[], explicit: readonly Adjust[]): VibeMatch[] {
  const taken = new Set(explicit.map((a) => a.accord))
  return matched.map(({ vibe, accords }) => ({
    vibe,
    accords: accords.filter((accord) => !taken.has(accord)),
  }))
}

/**
 * Run a typed query: resolve the anchor (never guessing between close names),
 * shift its vector by the adjustments and context, then rank the filtered corpus.
 */
export function runQuery(query: ParsedQuery, corpus: QueryCorpus): QueryResult {
  const resolved = resolveAnchor(query.anchor, corpus)
  const anchorText = query.anchor ?? ''
  if (resolved.kind === 'missing') return { status: 'anchor-not-found', anchor: anchorText }
  if (resolved.kind === 'pick') {
    return { status: 'pick-anchor', anchor: anchorText, choices: resolved.choices }
  }

  const anchor = resolved.kind === 'found' ? resolved.vector : null
  const known = knownAccords(corpus)
  const unknown = new Set(query.adjust.filter((a) => !known.has(a.accord)).map((a) => a.accord))
  const usable = query.adjust.filter((a) => !unknown.has(a.accord))
  const vibes = matchVibes(query.vibes, known)
  const unsupported = [...new Set([...unknown, ...vibes.unsupported])]
  const applied = withoutExplicit(vibes.matched, usable)
  const pushed = [...new Set(applied.flatMap((m) => m.accords))].map((accord) => ({
    accord,
    dir: 'more' as const,
  }))
  const warmth = contextWarmth(query.context)
  const signal = { ...query, adjust: [...usable, ...pushed] }
  if (!hasSignal(anchor, signal, warmth)) return { status: 'empty' }

  const target = buildTarget(anchor, signal.adjust, warmth)
  const ranked = rankTarget(target, anchor, { ...query, adjust: usable }, corpus)
  return {
    status: 'ok',
    anchor: anchor?.perfume.id ?? null,
    ...ranked,
    vibes: applied,
    unsupported,
  }
}
