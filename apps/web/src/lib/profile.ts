/**
 * The taste profile. The SPA reads ratings and the wishlist under RLS and posts
 * them to the API, which holds the corpus vectors and folds them into a taste
 * vector. The request sits in the query key, so a new rating refetches.
 */
import type { AccordSource, MapAxis, TasteProfile } from '@fde/domain'
import { useQuery } from '@tanstack/react-query'
import { isUnauthorized, postJson } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { AXIS_WORDS, LARGE, LEVEL } from '@/lib/compare'
import type { ListStatus } from '@/lib/perfume-list'
import { useRatings, VERDICT_SCORES, verdictFromScore, type UserRating } from '@/lib/ratings'
import { useWardrobe, type WardrobeItem } from '@/lib/wardrobe'

export interface ProfileRequest {
  ratings: { slug: string; score: number }[]
  wishlist: string[]
  /** the rest of the wardrobe: kept off "for you", no pull on the taste */
  wardrobe: string[]
}

/** Sorted by slug, so the same ratings always make the same query key. */
export function toProfileRequest(ratings: UserRating[], wardrobe: WardrobeItem[]): ProfileRequest {
  const bySlug = (a: string, b: string) => a.localeCompare(b)
  return {
    ratings: ratings
      .map((r) => ({ slug: r.slug, score: VERDICT_SCORES[r.verdict] }))
      .sort((a, b) => bySlug(a.slug, b.slug)),
    wishlist: wardrobe
      .filter((item) => item.status === 'wishlist')
      .map((item) => item.slug)
      .sort(bySlug),
    wardrobe: wardrobe
      .filter((item) => item.status !== 'wishlist')
      .map((item) => item.slug)
      .sort(bySlug),
  }
}

export function fetchProfile(request: ProfileRequest): Promise<TasteProfile> {
  return postJson('/profile', request)
}

export type ProfileStatus = Exclude<ListStatus, 'empty'>

const WAITING: ProfileStatus[] = ['checking-session', 'signed-out', 'error', 'loading']

/** The first input still waiting (in that order) decides; stale profile data stays on screen. */
export function profileStatus(input: {
  sources: ListStatus[]
  hasData: boolean
  isError: boolean
}): ProfileStatus {
  for (const status of WAITING) if (input.sources.includes(status)) return status
  if (input.hasData) return 'ready'
  return input.isError ? 'error' : 'loading'
}

export function useProfile() {
  const { session } = useSession()
  const userId = session?.user.id ?? null
  const ratings = useRatings()
  const wardrobe = useWardrobe()
  const inputsReady = [ratings.status, wardrobe.status].every((s) => s === 'ready' || s === 'empty')
  const request = toProfileRequest(ratings.ratings, wardrobe.items)
  const query = useQuery({
    queryKey: ['profile', userId, JSON.stringify(request)],
    queryFn: () => fetchProfile(request),
    enabled: userId !== null && inputsReady,
    retry: (count, error) => !isUnauthorized(error) && count < 1,
    // Keep the last profile while a new rating refetches, but never another account's.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === userId ? previous : undefined,
  })
  const status = profileStatus({
    sources: [ratings.status, wardrobe.status],
    hasData: query.data !== undefined,
    isError: query.isError,
  })
  return {
    status,
    profile: query.data ?? null,
    wishlistCount: request.wishlist.length,
    error: ratings.error ?? wardrobe.error ?? query.error,
  }
}

/** "a little warm", "skin-like", or null when the lean is too small to feel. */
function axisLean(axis: MapAxis, value: number): string | null {
  const size = Math.abs(value)
  if (size < LEVEL) return null
  const words = AXIS_WORDS[axis]
  const word = value > 0 ? words.high : words.low
  return size < LARGE ? `a little ${word}` : word
}

export function leanWords(lean: { freshWarm: number; cleanSensual: number }): string {
  const parts = [
    axisLean('freshWarm', lean.freshWarm),
    axisLean('cleanSensual', lean.cleanSensual),
  ].filter((part) => part !== null)
  if (parts.length === 0) return 'you sit near the middle of the map'
  return `you lean ${parts.join(' and ')}`
}

/** How the user put this perfume in their taste, in their own words. */
export function sourceVerdict(source: AccordSource): string {
  if (source.source === 'wishlist') return 'on your wishlist'
  return verdictFromScore(source.weight) ?? 'rated'
}

/** "love", "like": the verb for a perfume cited as the reason for a suggestion. */
export function becauseVerb(source: AccordSource): string {
  return source.weight >= 2 ? 'love' : 'like'
}

/** "from 8 ratings and 2 on your wishlist", leaving out an empty wishlist. */
export function basisWords(ratingCount: number, wishlistCount: number): string {
  const ratings = `from ${ratingCount} ${ratingCount === 1 ? 'rating' : 'ratings'}`
  if (wishlistCount === 0) return ratings
  return `${ratings} and ${wishlistCount} on your wishlist`
}

/** A share of the taste as a whole percent, never 0% for a listed accord. */
export function sharePercent(share: number): string {
  return `${Math.max(1, Math.round(Math.abs(share) * 100))}%`
}
