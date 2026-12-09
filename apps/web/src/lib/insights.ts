/**
 * Wear-log insights. The SPA reads the user's wears under RLS (the same query the
 * wardrobe counts use) and posts season, occasion and slug to the API, which knows
 * each perfume's accords.
 */
import type { AccordPattern, FavouritePattern, WearDimension, WearInsights } from '@fde/domain'
import { useQuery } from '@tanstack/react-query'
import { isUnauthorized, postJson } from '@/lib/api'
import type { WearRow } from '@/lib/wear-log-draft'
import { useAllWears } from '@/lib/wear-logs'

export interface InsightsRequest {
  wears: { slug: string; season: string | null; occasion: string | null }[]
}

/** Sorted, so the same logs always make the same query key whatever order they come in. */
export function toInsightsRequest(rows: WearRow[]): InsightsRequest {
  const wears = rows.flatMap((row) =>
    row.fragrances
      ? [{ slug: row.fragrances.slug, season: row.season, occasion: row.occasion }]
      : [],
  )
  const key = (w: InsightsRequest['wears'][number]) => `${w.slug}|${w.season}|${w.occasion}`
  return { wears: wears.sort((a, b) => key(a).localeCompare(key(b))) }
}

export function fetchInsights(request: InsightsRequest): Promise<WearInsights> {
  return postJson('/insights', request)
}

export type InsightsStatus = 'hidden' | 'loading' | 'error' | 'ready'

export function useWearInsights() {
  const wears = useAllWears(toInsightsRequest)
  const request = wears.query.data
  const query = useQuery({
    queryKey: ['wear-insights', JSON.stringify(request ?? null)],
    queryFn: () => fetchInsights(request!),
    enabled: request !== undefined,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
  })
  const status: InsightsStatus =
    wears.authLoading || !wears.signedIn
      ? 'hidden'
      : wears.query.isError || query.isError
        ? 'error'
        : query.data
          ? 'ready'
          : 'loading'
  return { status, insights: query.data ?? null, error: wears.query.error ?? query.error }
}

const OCCASION_WORDS: Record<string, string> = {
  everyday: 'day to day',
  work: 'at work',
  date: 'on dates',
  evening: 'in the evening',
  event: 'at events',
  home: 'at home',
}

/** "in summer", "at work"; an occasion the app does not write reads as "for <label>". */
export function bucketWords(dimension: WearDimension, bucket: string): string {
  if (dimension === 'season') return `in ${bucket}`
  return OCCASION_WORDS[bucket] ?? `for ${bucket}`
}

const pct = (share: number) => `${Math.round(share * 100)}%`

/** "in summer you reach for citrus" + "5 of 6 wears, 40% overall". */
export function accordPatternWords(p: AccordPattern): { headline: string; detail: string } {
  const count = Math.round(p.share * p.wears)
  return {
    headline: `${bucketWords(p.dimension, p.bucket)} you reach for ${p.accord}`,
    detail: `${count} of ${p.wears} wears, against ${pct(p.overall)} of all your wears`,
  }
}

/** "at work you mostly wear" + "4 of 7 wears". */
export function favouriteWords(p: FavouritePattern): { headline: string; detail: string } {
  return {
    headline: `${bucketWords(p.dimension, p.bucket)} you mostly wear`,
    detail: `${p.perfume.count} of ${p.wears} wears`,
  }
}
