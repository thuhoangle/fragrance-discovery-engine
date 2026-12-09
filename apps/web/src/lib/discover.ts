import {
  FILTER_KEYS,
  MAX_ADJUSTS,
  MAX_ANCHOR_LENGTH,
  MAX_FILTER_LENGTH,
  SEASONS,
  TIMES,
  type AdjustDir,
  type MatchExplanation,
  type ParsedQuery,
  type PerfumeFilter,
  type Season,
  type TimeOfDay,
} from '@fde/domain'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { isUnauthorized, postJson, type PerfumeSummaryApi } from '@/lib/api'

export const MAX_SUGGESTIONS = 4

export interface DiscoverParams extends PerfumeFilter {
  like?: string
  more: string[]
  less: string[]
  season?: Season
  time?: TimeOfDay
}

/** The URL shape: empty lists stay out of the address bar. */
export type DiscoverSearch = Omit<DiscoverParams, 'more' | 'less'> & {
  more?: string[]
  less?: string[]
}

export type DiscoverCard = PerfumeSummaryApi & { accords: string[] }

export interface DiscoverRowApi extends DiscoverCard {
  score: number
  explanation?: MatchExplanation
  adjusted: { accord: string; dir: AdjustDir; met: boolean }[]
}

export type DiscoverApi =
  | {
      status: 'ok'
      anchor: DiscoverCard | null
      rows: DiscoverRowApi[]
      candidates: number
      unsupported: string[]
    }
  | { status: 'pick-anchor'; anchor: string; choices: (DiscoverCard & { score: number })[] }
  | { status: 'anchor-not-found'; anchor: string }
  | { status: 'empty' }

// Values past the API's caps are dropped here, so a hand-edited URL still gets results.
const text = (value: unknown, max = MAX_FILTER_LENGTH): string | undefined => {
  const out = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
  return out === '' || out.length > max ? undefined : out
}

/** The router JSON-parses search values, so a list may arrive as an array, a string or a number. */
function textList(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value]
  return [...new Set(items.flatMap((item) => text(item) ?? []))]
}

const oneOf = <T extends string>(values: readonly T[], value: unknown): T | undefined =>
  (values as readonly unknown[]).includes(value) ? (value as T) : undefined

/** URL search → params; an accord listed under both more and less keeps only "more". */
export function parseDiscoverSearch(search: Record<string, unknown>): DiscoverSearch {
  const more = textList(search['more']).slice(0, MAX_ADJUSTS)
  const less = textList(search['less'])
    .filter((accord) => !more.includes(accord))
    .slice(0, MAX_ADJUSTS - more.length)
  const params: DiscoverSearch = {
    ...(more.length > 0 && { more }),
    ...(less.length > 0 && { less }),
  }
  const like = text(search['like'], MAX_ANCHOR_LENGTH)
  if (like) params.like = like
  const season = oneOf(SEASONS, search['season'])
  if (season) params.season = season
  const time = oneOf(TIMES, search['time'])
  if (time) params.time = time
  for (const key of FILTER_KEYS) {
    const value = text(search[key])
    if (value) params[key] = value
  }
  return params
}

export function toDiscoverParams({ more = [], less = [], ...rest }: DiscoverSearch): DiscoverParams {
  return { ...rest, more, less }
}

export function toDiscoverSearch({ more, less, ...rest }: DiscoverParams): DiscoverSearch {
  return { ...rest, ...(more.length > 0 && { more }), ...(less.length > 0 && { less }) }
}

export function toParsedQuery(params: DiscoverParams): ParsedQuery {
  const filters: PerfumeFilter = {}
  for (const key of FILTER_KEYS) {
    const value = params[key]
    if (value) filters[key] = value
  }
  const context = {
    ...(params.season && { season: params.season }),
    ...(params.time && { time: params.time }),
  }
  return {
    ...(params.like && { anchor: params.like }),
    adjust: [
      ...params.more.map((accord) => ({ accord, dir: 'more' as const })),
      ...params.less.map((accord) => ({ accord, dir: 'less' as const })),
    ],
    ...(Object.keys(context).length > 0 && { context }),
    filters,
    vibes: [],
  }
}

/** Tapping a chip: adds the accord in that direction, or takes it off if it is already there. */
export function toggleAdjust(
  params: DiscoverParams,
  accord: string,
  dir: AdjustDir,
): DiscoverParams {
  const already = params[dir].includes(accord)
  const more = params.more.filter((a) => a !== accord)
  const less = params.less.filter((a) => a !== accord)
  if (already) return { ...params, more, less }
  return dir === 'more'
    ? { ...params, more: [...more, accord], less }
    : { ...params, more, less: [...less, accord] }
}

/**
 * Chips to offer: "less" for the anchor's own accords, "more" for the accords the
 * results carry most often that the anchor lacks. Accords already adjusted are left out.
 */
export function suggestAdjusts(
  anchor: DiscoverCard | null,
  rows: readonly DiscoverRowApi[],
  params: DiscoverParams,
): { less: string[]; more: string[] } {
  const used = new Set([...params.more, ...params.less])
  const own = new Set(anchor?.accords ?? [])
  const counts = new Map<string, number>()
  for (const row of rows) {
    for (const accord of row.accords) counts.set(accord, (counts.get(accord) ?? 0) + 1)
  }
  const more = [...counts]
    .filter(([accord]) => !own.has(accord) && !used.has(accord))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([accord]) => accord)
  return {
    less: [...own].filter((accord) => !used.has(accord)).slice(0, MAX_SUGGESTIONS),
    more: more.slice(0, MAX_SUGGESTIONS),
  }
}

export function useDiscover(params: DiscoverParams, userId: string | null) {
  const query = toParsedQuery(params)
  return useQuery({
    queryKey: ['discover', userId, query],
    queryFn: () => postJson<DiscoverApi>('/search', query),
    enabled: userId !== null,
    placeholderData: keepPreviousData,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
  })
}
