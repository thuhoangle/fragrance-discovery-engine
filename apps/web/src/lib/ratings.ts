/**
 * The signed-in user's perfume ratings, read and written straight from the
 * browser through supabase-js. RLS on `ratings` limits every query to the
 * caller's own rows and the DB stamps `user_id`, so the client never sends it.
 * `perceived_tags` is never sent, so an upsert leaves it as it was.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/lib/auth'
import { listStatus } from '@/lib/perfume-list'
import { supabase } from '@/lib/supabase'

export type Verdict = 'love' | 'like' | 'meh' | 'dislike'

/**
 * `ratings.score` is −2..+2, "dislike..love". The UI has four answers, so the
 * ends stay at ±2, meh is neutral and −1 is unused. The taste vector (M5)
 * multiplies by the score, so a dislike pushes away as hard as a love pulls.
 */
export const VERDICT_SCORES = {
  love: 2,
  like: 1,
  meh: 0,
  dislike: -2,
} as const satisfies Record<Verdict, number>

/** Display order, strongest first. */
export const VERDICTS = ['love', 'like', 'meh', 'dislike'] as const satisfies readonly Verdict[]

/** Any negative score reads as dislike, so a −1 written elsewhere still shows. */
export function verdictFromScore(score: number): Verdict | null {
  if (score < 0 && score >= -2) return 'dislike'
  return VERDICTS.find((verdict) => VERDICT_SCORES[verdict] === score) ?? null
}

export interface RatingRow {
  fragrance_id: string
  score: number
  updated_at: string
  fragrances: { slug: string } | null
}

export interface UserRating {
  fragranceId: string
  slug: string
  verdict: Verdict
  updatedAt: string
}

export function toUserRatings(rows: RatingRow[]): UserRating[] {
  return rows.flatMap((row) => {
    const verdict = verdictFromScore(row.score)
    if (!row.fragrances || !verdict) return []
    return [
      {
        fragranceId: row.fragrance_id,
        slug: row.fragrances.slug,
        verdict,
        updatedAt: row.updated_at,
      },
    ]
  })
}

const RATINGS_SELECT = 'fragrance_id,score,updated_at,fragrances(slug)'

function client() {
  if (!supabase) {
    throw new Error('Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY')
  }
  return supabase
}

async function fetchRatings(): Promise<UserRating[]> {
  const { data, error } = await client()
    .from('ratings')
    .select(RATINGS_SELECT)
    .order('updated_at', { ascending: false })
  if (error) throw new Error(`loading ratings failed: ${error.message}`)
  return toUserRatings(data)
}

async function ratePerfume(input: { slug: string; verdict: Verdict }): Promise<void> {
  const db = client()
  const { data: perfume, error: lookupError } = await db
    .from('fragrances')
    .select('id')
    .eq('slug', input.slug)
    .maybeSingle()
  if (lookupError) throw new Error(`finding ${input.slug} failed: ${lookupError.message}`)
  if (!perfume) throw new Error(`no perfume with slug ${input.slug}`)
  // The primary key is (user_id, fragrance_id); a trigger moves updated_at on update.
  const { error } = await db
    .from('ratings')
    .upsert(
      { fragrance_id: perfume.id, score: VERDICT_SCORES[input.verdict] },
      { onConflict: 'user_id,fragrance_id' },
    )
  if (error) throw new Error(`rating ${input.slug} failed: ${error.message}`)
}

async function clearRating(fragranceId: string): Promise<void> {
  const { data, error } = await client()
    .from('ratings')
    .delete()
    .eq('fragrance_id', fragranceId)
    .select('fragrance_id')
  if (error) throw new Error(`clearing rating failed: ${error.message}`)
  // RLS turns a missing delete policy into "0 rows", not an error.
  if (data.length === 0) throw new Error('clearing rating failed: no rating was removed')
}

const RATINGS_KEY = ['ratings'] as const

/** The user's ratings, newest first, plus a slug lookup. */
export function useRatings() {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: [...RATINGS_KEY, userId],
    queryFn: fetchRatings,
    enabled: userId !== null,
    retry: false,
  })
  const ratings = query.data ?? []
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: query.isPending,
    isError: query.isError,
    count: ratings.length,
  })
  const bySlug = new Map(ratings.map((rating) => [rating.slug, rating]))
  return { status, ratings, bySlug, error: query.error }
}

/** Rate and clear share one pending flag and refresh the ratings when they settle. */
export function useRatingMutations() {
  const queryClient = useQueryClient()
  const onSettled = () => queryClient.invalidateQueries({ queryKey: RATINGS_KEY })
  const rate = useMutation({ mutationFn: ratePerfume, onSettled })
  const clear = useMutation({ mutationFn: clearRating, onSettled })
  const mutations = [rate, clear]
  // Clear the other mutation so `error` always belongs to the latest action.
  const resetAll = () => mutations.forEach((m) => m.reset())
  return {
    /**
     * Resolves with this call's own error (or null). A newer call detaches the
     * observer from an older one in flight, so `error` alone can miss a failure.
     */
    rate: (input: { slug: string; verdict: Verdict }): Promise<Error | null> => {
      resetAll()
      return rate.mutateAsync(input).then(
        () => null,
        (err: unknown) => (err instanceof Error ? err : new Error(String(err))),
      )
    },
    clear: (fragranceId: string) => {
      resetAll()
      clear.mutate(fragranceId)
    },
    pending: mutations.some((m) => m.isPending),
    error: mutations.find((m) => m.isError)?.error ?? null,
  }
}
