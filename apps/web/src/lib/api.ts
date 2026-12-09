/**
 * Web ↔ API bridge. Perfume data comes from the Hono API, which reads the
 * Supabase corpus and ranks inside `@fde/domain`. The public perfume id is the
 * slug. Every call carries the caller's Supabase JWT; without one the API
 * answers 401 and the screens say so.
 */
import {
  FAMILY_BY_ID,
  FILTER_KEYS,
  type Facets,
  type MatchExplanation,
  type PerfumeFilter,
  type PigmentFamily,
} from '@fde/domain'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { PyramidTier, SimilarRow } from '@/data'
import { currentAccessToken } from '@/lib/auth'

const API_BASE = '/api'

export interface SimilarComponents {
  accords: number
  notes: number
  family: number
  dims: number
}

export interface SimilarApiRow {
  slug: string
  name: string
  brand: string
  concentration?: string
  releaseYear?: number
  /** product pigment id, e.g. 'woods' or 'amber' */
  family?: string
  score: number
  raw: number
  penalty: number
  components: SimilarComponents
  explanation: MatchExplanation
}

export interface SimilarApi {
  base: string
  baseName: string
  /** the filter the API applied, as parsed */
  filter: PerfumeFilter
  /** how many perfumes passed the filter (the base excluded) */
  candidates: number
  count: number
  rows: SimilarApiRow[]
}

export type NotePosition = 'top' | 'middle' | 'base' | 'unspecified'

export interface PerfumeApi {
  slug: string
  name: string
  brand: string
  concentration: string | null
  releaseYear: number | null
  family: string | null
  notes: Record<NotePosition, string[]>
  accords: { name: string; strength: number | null }[]
}

export interface PerfumeSummaryApi {
  slug: string
  name: string
  brand: string
  concentration: string | null
  releaseYear: number | null
  family: string | null
}

export interface PerfumesApi {
  perfumes: PerfumeSummaryApi[]
  /** requested slugs the corpus does not hold (unknown or merged) */
  missing: string[]
}

/** A non-2xx answer from the API, with its status so screens can tell 401 from 404. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

async function requestJson<T>(path: string, body?: unknown): Promise<T> {
  const token = await currentAccessToken()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const init: RequestInit = { headers }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.method = 'POST'
    init.body = JSON.stringify(body)
  }
  const res = await fetch(`${API_BASE}${path}`, init)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const { error, detail } = body as { error?: string; detail?: string }
    const message = error ?? `HTTP ${res.status}`
    throw new ApiError(detail ? `${message}: ${detail}` : message, res.status)
  }
  return res.json() as Promise<T>
}

export function getJson<T>(path: string): Promise<T> {
  return requestJson(path)
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return requestJson(path, body)
}

/** `?base=<slug>` plus the set filter fields, in a stable order. */
export function similarityQuery(slug: string, filter: PerfumeFilter = {}): string {
  const params = new URLSearchParams({ base: slug })
  for (const key of FILTER_KEYS) {
    const value = filter[key]
    if (value) params.set(key, value)
  }
  return params.toString()
}

export function fetchSimilar(slug: string, filter: PerfumeFilter = {}): Promise<SimilarApi> {
  return getJson(`/similarity?${similarityQuery(slug, filter)}`)
}

export function fetchFacets(): Promise<Facets> {
  return getJson('/similarity/facets')
}

export function fetchPerfume(slug: string): Promise<PerfumeApi> {
  return getJson(`/perfumes/${encodeURIComponent(slug)}`)
}

export function fetchPerfumes(slugs: readonly string[]): Promise<PerfumesApi> {
  return getJson(`/perfumes?slugs=${slugs.map(encodeURIComponent).join(',')}`)
}

export interface MapPointApi {
  slug: string
  name: string
  brand: string
  family: string | null
  /** −1 fresh … +1 warm */
  freshWarm: number
  /** −1 soapy … +1 skin-like */
  cleanSensual: number
}

export interface MapApi {
  points: MapPointApi[]
  extent: { freshWarm: [number, number]; cleanSensual: [number, number] }
  unplaced: number
}

export function fetchMap(): Promise<MapApi> {
  return getJson('/map')
}

export interface ReviewRowApi {
  slug: string
  name: string
  brand: string
  noteCount: number
}

/** `GET /api/admin/review`: corpus data quality, admin only (403 for anyone else). */
export interface CorpusReviewApi {
  counts: { total: number; active: number; pending: number; merged: number }
  testStubs: ReviewRowApi[]
  merged: { total: number; dangling: (ReviewRowApi & { mergedInto: string | null })[] }
  noNotes: ReviewRowApi[]
  thinNotes: ReviewRowApi[]
  noConcentration: ReviewRowApi[]
  noFamily: ReviewRowApi[]
}

export function fetchAdminReview(): Promise<CorpusReviewApi> {
  return getJson('/admin/review')
}

/** The API needs a session: the query waits for one; the user id in the key refetches on sign-in. */
export function useSimilar(slug: string, userId: string | null, filter: PerfumeFilter = {}) {
  return useQuery({
    queryKey: ['similar', slug, userId, similarityQuery(slug, filter)],
    queryFn: () => fetchSimilar(slug, filter),
    enabled: !!slug && userId !== null,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
    // A filter change keeps the last list on screen until the new one lands.
    placeholderData: keepPreviousData,
  })
}

/** Filter options for the Similar panel; the corpus changes rarely, so cache it for the session. */
export function useFacets(userId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['similarity-facets', userId],
    queryFn: fetchFacets,
    enabled: enabled && userId !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
  })
}

export function usePerfume(slug: string, userId: string | null) {
  return useQuery({
    queryKey: ['perfume', slug, userId],
    queryFn: () => fetchPerfume(slug),
    enabled: !!slug && userId !== null,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
  })
}

/** A domain pigment id from the API, or null when the corpus row has no known family. */
export function pigmentOf(family?: string | null): PigmentFamily | null {
  return family && Object.hasOwn(FAMILY_BY_ID, family) ? (family as PigmentFamily) : null
}

function closeness(score: number): string {
  if (score >= 0.6) return 'very close'
  if (score >= 0.45) return 'close'
  return 'related'
}

/**
 * Map an API neighbour row to the SimilarPanel's shape. The bar and the word use the
 * final score, the value the list is sorted by, so bars never step up down the list.
 */
export function toSimilarRows(rows: SimilarApiRow[]): SimilarRow[] {
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    closeness: closeness(row.score),
    score: Math.min(100, Math.round(row.score * 100)),
    family: pigmentOf(row.family),
    explanation: row.explanation,
  }))
}

const TIER_LABEL: Record<Exclude<NotePosition, 'unspecified'>, string> = {
  top: 'first 15 min',
  middle: 'a few hours',
  base: 'until it fades',
}

/**
 * The pyramid shows the lead note of each layer; the rest go to "more notes".
 * A flat list (only `unspecified`) has no layers to show, so it is all "more".
 */
export function toPyramid(notes: Record<NotePosition, string[]>): {
  tiers: PyramidTier[]
  more: string[]
} {
  const tiers: PyramidTier[] = []
  const more: string[] = []
  const layers = ['top', 'middle', 'base'] as const
  layers.forEach((pos, i) => {
    const [lead, ...rest] = notes[pos]
    if (lead) tiers.push({ pos: TIER_LABEL[pos], name: lead, tone: (i + 1) as PyramidTier['tone'] })
    more.push(...rest)
  })
  more.push(...notes.unspecified)
  return { tiers, more }
}
