import type { PigmentFamily } from '@fde/domain'
import { useQuery } from '@tanstack/react-query'
import { fetchPerfumes, pigmentOf, type PerfumeSummaryApi } from '@/lib/api'
import { useSession } from '@/lib/auth'

export interface PerfumeCard {
  slug: string
  name: string
  brand: string
  /** brand · concentration · year, skipping what the corpus lacks */
  byline: string
  family: PigmentFamily | null
}

export type ListStatus = 'checking-session' | 'signed-out' | 'loading' | 'error' | 'empty' | 'ready'

export function toPerfumeCards(rows: PerfumeSummaryApi[]): PerfumeCard[] {
  return rows.map((row) => ({
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    byline: [row.brand, row.concentration, row.releaseYear]
      .filter((part) => part !== null && part !== '')
      .join(' · '),
    family: pigmentOf(row.family),
  }))
}

/** One status per screen state, so each screen renders exactly one branch. */
export function listStatus(input: {
  authLoading: boolean
  signedIn: boolean
  isPending: boolean
  isError: boolean
  count: number
}): ListStatus {
  if (input.authLoading) return 'checking-session'
  if (!input.signedIn) return 'signed-out'
  // A failed background refetch keeps the last data: keep showing it.
  if (input.count > 0) return 'ready'
  if (input.isError) return 'error'
  if (input.isPending) return 'loading'
  return input.count === 0 ? 'empty' : 'ready'
}

/**
 * Corpus perfumes for a fixed slug list. The API needs a session, so the query
 * waits for one; the user id sits in the key so signing in refetches.
 */
export function usePerfumeList(slugs: readonly string[]) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: ['perfumes', slugs.join(','), userId],
    queryFn: () => fetchPerfumes(slugs),
    enabled: userId !== null,
    retry: false,
  })
  const perfumes = query.data ? toPerfumeCards(query.data.perfumes) : []
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: query.isPending,
    isError: query.isError,
    count: perfumes.length,
  })
  return { status, perfumes, missing: query.data?.missing ?? [], error: query.error }
}
