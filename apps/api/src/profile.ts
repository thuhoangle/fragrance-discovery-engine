import type { TasteRating } from '@fde/domain'

/** Far above any one person's ratings; it only bounds the work one request can ask for. */
export const MAX_PROFILE_ENTRIES = 2000
const MAX_SLUG_LENGTH = 200

export interface ProfileRequest {
  ratings: TasteRating[]
  wishlist: string[]
  /** other wardrobe slugs: kept off "for you", no pull on the taste */
  wardrobe: string[]
}

export type ProfileParse = { ok: true; request: ProfileRequest } | { ok: false; error: string }

const isSlug = (x: unknown): x is string =>
  typeof x === 'string' && x.length > 0 && x.length <= MAX_SLUG_LENGTH

/**
 * `{ ratings: [{ slug, score }], wishlist: [slug], wardrobe?: [slug] }` from the SPA,
 * which reads them under RLS. Scores are `ratings.score` integers, −2..2. The body
 * only shapes the caller's own profile, so it is checked for shape and size, not
 * ownership.
 */
export function parseProfileRequest(body: unknown): ProfileParse {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, error: 'body must be an object' }
  }
  const { ratings, wishlist, wardrobe = [] } = body as Record<string, unknown>
  if (!Array.isArray(ratings) || !Array.isArray(wishlist) || !Array.isArray(wardrobe)) {
    return { ok: false, error: 'ratings, wishlist and wardrobe must be arrays' }
  }
  if (ratings.length + wishlist.length + wardrobe.length > MAX_PROFILE_ENTRIES) {
    return { ok: false, error: `more than ${MAX_PROFILE_ENTRIES} entries` }
  }

  const seen = new Set<string>()
  const parsed: TasteRating[] = []
  for (const entry of ratings as unknown[]) {
    const { slug, score } = (entry ?? {}) as Record<string, unknown>
    if (!isSlug(slug)) return { ok: false, error: 'each rating needs a slug' }
    if (!Number.isInteger(score) || Math.abs(score as number) > 2) {
      return { ok: false, error: `rating for ${slug} must be an integer from -2 to 2` }
    }
    if (seen.has(slug)) return { ok: false, error: `${slug} is rated twice` }
    seen.add(slug)
    parsed.push({ id: slug, score: score as number })
  }
  if (!wishlist.every(isSlug) || !wardrobe.every(isSlug)) {
    return { ok: false, error: 'wishlist and wardrobe entries must be slugs' }
  }
  return { ok: true, request: { ratings: parsed, wishlist, wardrobe } }
}
