/**
 * Web ↔ API bridge for slice ②. The SPA's real data now travels over HTTP to
 * the Hono API (`/api/similarity`), which ranks inside `@fde/domain` — so the
 * query path is domain → API → fetch → UI, not a local copy of the math.
 *
 * Auth (slice ④): the API verifies the caller's real Supabase JWT server-side,
 * so the SPA attaches its session access token — no stub token. Unauthenticated
 * requests get 401, and the detail screen surfaces that honestly.
 */
import { useQuery } from '@tanstack/react-query'
import type { FamilyId } from '@/data'
import { currentAccessToken } from '@/lib/auth'

const API_BASE = '/api'

export interface SimilarComponents {
  accords: number
  notes: number
  family: number
  dims: number
}

export interface SimilarApiRow {
  id: string
  name: string
  brand: string
  concentration?: string
  releaseYear?: number
  /** domain pseudo-family accord, e.g. 'woody' — not a web FamilyId */
  family?: string
  score: number
  raw: number
  penalty: number
  components: SimilarComponents
  why: string[]
}

export interface SimilarApi {
  base: string
  baseName: string
  count: number
  rows: SimilarApiRow[]
}

export async function fetchSimilar(base: string): Promise<SimilarApi> {
  const token = await currentAccessToken()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_BASE}/similarity?base=${encodeURIComponent(base)}`, { headers })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const message = (body as { error?: string }).error ?? `HTTP ${res.status}`
    throw new Error(message)
  }
  return res.json()
}

/** React Query hook bound to the live API — the "similar" query key. */
export function useSimilar(base: string) {
  return useQuery({
    queryKey: ['similar', base],
    queryFn: () => fetchSimilar(base),
    enabled: !!base,
  })
}

const DOMAIN_FAMILY_TO_WEB: Record<string, FamilyId> = {
  woody: 'woods',
  citrus: 'citrus',
  fresh: 'fresh',
  green: 'fresh',
  aquatic: 'fresh',
  fougere: 'fresh',
  floral: 'whiteflower',
  powdery: 'whiteflower',
  chypre: 'woods',
  oriental: 'gourmand',
  gourmand: 'gourmand',
  smoky: 'spices',
  spicy: 'spices',
  animal: 'animalic',
}

/** Map a domain accord/family token to a web FamilyId for the panel's dot color. */
export function webFamily(token?: string): FamilyId {
  return token ? (DOMAIN_FAMILY_TO_WEB[token] ?? 'woods') : 'woods'
}

function closeness(score: number): string {
  if (score >= 0.6) return 'very close'
  if (score >= 0.45) return 'close'
  return 'related'
}

/** Map an API neighbor row to the SimilarPanel's shape (score as a 0–100 bar). */
export function toSimilarRows(rows: SimilarApiRow[]) {
  return rows.map((row) => ({
    name: row.name,
    brand: row.brand,
    closeness: closeness(row.raw),
    score: Math.round(row.raw * 100),
    family: webFamily(row.family),
  }))
}

/** "Why they match" — the closest neighbor's shared traits from the domain. */
export function whyForTopMatch(rows: SimilarApiRow[]): string[] {
  if (rows.length === 0) return []
  const why = rows[0]?.why ?? []
  return why.length > 0 ? why : ['ranked by the domain engine']
}
