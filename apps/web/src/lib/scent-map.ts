import type { PigmentFamily } from '@fde/domain'
import { useQuery } from '@tanstack/react-query'
import { scaleLinear } from 'd3-scale'
import { fetchMap, pigmentOf, type MapApi } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { listStatus } from '@/lib/perfume-list'
import type { WardrobeItem, WardrobeStatus } from '@/lib/wardrobe'

/** How a wardrobe perfume is marked on the map; tried and sold ones are not. */
export type MapMark = 'have' | 'want'

const MARK_BY_STATUS: Record<WardrobeStatus, MapMark | null> = {
  owned: 'have',
  sample: 'have',
  decant: 'have',
  wishlist: 'want',
  tried: null,
  sold: null,
}

export function wardrobeMarks(items: readonly WardrobeItem[]): Map<string, MapMark> {
  const marks = new Map<string, MapMark>()
  for (const item of items) {
    const mark = MARK_BY_STATUS[item.status]
    if (mark) marks.set(item.slug, mark)
  }
  return marks
}

export interface MapSize {
  width: number
  height: number
}

export interface PlacedPoint {
  slug: string
  name: string
  brand: string
  family: PigmentFamily | null
  mark: MapMark | null
  /** pixels from the left edge: soapy … skin-like */
  x: number
  /** pixels from the top edge: warm … bright */
  y: number
}

/** Room around the plot so edge dots and their rings stay inside the frame. */
export const MAP_INSET = 18

/**
 * Screen positions for every map point. Clean↔sensual runs left to right and
 * fresh↔warm bottom to top, each scale fitted to the API's min–max extent.
 * Marked perfumes come last so they paint above the corpus.
 */
export function placePoints(
  map: MapApi,
  marks: ReadonlyMap<string, MapMark>,
  size: MapSize,
): PlacedPoint[] {
  const x = scaleLinear()
    .domain(widen(map.extent.cleanSensual))
    .range([MAP_INSET, size.width - MAP_INSET])
  const y = scaleLinear()
    .domain(widen(map.extent.freshWarm))
    .range([size.height - MAP_INSET, MAP_INSET])
  const placed = map.points.map((p) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    family: pigmentOf(p.family),
    mark: marks.get(p.slug) ?? null,
    x: x(p.cleanSensual),
    y: y(p.freshWarm),
  }))
  return [...placed.filter((p) => !p.mark), ...placed.filter((p) => p.mark)]
}

/** A one-value extent would collapse the scale onto a single pixel. */
function widen([lo, hi]: [number, number]): [number, number] {
  return lo < hi ? [lo, hi] : [lo - 1, hi + 1]
}

/** The corpus map. It needs a session, so the query waits for one. */
export function useScentMap() {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: ['map', userId],
    queryFn: fetchMap,
    enabled: userId !== null,
    retry: false,
    staleTime: Infinity,
  })
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: query.isPending,
    isError: query.isError,
    count: query.data?.points.length ?? 0,
  })
  return { status, map: query.data ?? null, error: query.error }
}
