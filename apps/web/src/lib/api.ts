/**
 * Web ↔ API bridge. Perfume data comes from the Hono API, which reads the
 * Supabase corpus and ranks inside `@fde/domain`. The public perfume id is the
 * slug. Every call carries the caller's Supabase JWT; without one the API
 * answers 401 and the screens say so.
 */
import { FAMILY_BY_ID, type MatchExplanation, type PigmentFamily } from '@fde/domain'
import { useQuery } from '@tanstack/react-query'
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

async function getJson<T>(path: string): Promise<T> {
  const token = await currentAccessToken()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}${path}`, { headers })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const { error, detail } = body as { error?: string; detail?: string }
    const message = error ?? `HTTP ${res.status}`
    throw new ApiError(detail ? `${message}: ${detail}` : message, res.status)
  }
  return res.json() as Promise<T>
}

export function fetchSimilar(slug: string): Promise<SimilarApi> {
  return getJson(`/similarity?base=${encodeURIComponent(slug)}`)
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

/** The API needs a session: the query waits for one, and the user id in the key refetches on sign-in. */
export function useSimilar(slug: string, userId: string | null) {
  return useQuery({
    queryKey: ['similar', slug, userId],
    queryFn: () => fetchSimilar(slug),
    enabled: !!slug && userId !== null,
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

/** Map an API neighbour row to the SimilarPanel's shape (score as a 0–100 bar). */
export function toSimilarRows(rows: SimilarApiRow[]): SimilarRow[] {
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    closeness: closeness(row.raw),
    score: Math.min(100, Math.round(row.raw * 100)),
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
