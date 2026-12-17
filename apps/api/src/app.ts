// Hono app — routes shared by local dev and the Vercel handler. Every perfume
// route reads the Supabase corpus (corpus.ts) and ranks inside `@fde/domain`.
// The public perfume id is its slug; the uuid never leaves the database.

import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import {
  explainMatch,
  facetsOf,
  filterPredicate,
  rankSimilar,
  tasteProfile,
  wearInsights,
} from '@fde/domain'
import { adminOnly, fetchReviewRows, reviewCorpus } from './admin'
import { authGuard, type ApiEnv } from './auth'
import { getCorpus, type Corpus } from './corpus'
import { parseFilter } from './filters'
import { parseInsightsRequest } from './insights'
import { parseProfileRequest } from './profile'
import { parseSlugs, summariesFor } from './perfumes'
import { parseQueryBody, parseTextParam, queryFor, textParseFor } from './query'
import { nameSearchFor, parseNameQuery } from './search'
import { mapFor } from './map'

type AppEnv = { Variables: ApiEnv['Variables'] & { corpus: Corpus } }

export const app = new Hono<AppEnv>()

const NEIGHBOUR_LIMIT = 10

/** Loads the corpus with the caller's token; 503 with the cause if the load fails. */
const withCorpus = createMiddleware<AppEnv>(async (c, next) => {
  const token = c.get('accessToken')
  if (!token) return c.json({ error: 'unauthorized' }, 401)
  try {
    c.set('corpus', await getCorpus(token))
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    console.error(`corpus load failed: ${detail}`)
    return c.json(
      { error: 'corpus unavailable', detail, hint: 'the API could not read fragrances from Supabase' },
      503,
    )
  }
  await next()
})

app.get('/api/health', (c) => c.json({ ok: true, service: 'fragrance-discovery', slice: 'm1' }))

/** Card summaries for `?slugs=a,b,c`, in request order; unknown or merged slugs are `missing`. */
app.get('/api/perfumes', authGuard, withCorpus, (c) => {
  const parsed = parseSlugs(c.req.query('slugs'))
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)
  return c.json(summariesFor(c.get('corpus').detailBySlug, parsed.slugs))
})

/** Perfumes by name or brand (typos and accents tolerated), or every perfume of a family. */
app.get('/api/search/names', authGuard, withCorpus, (c) => {
  const parsed = parseNameQuery(c.req.query())
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)
  return c.json(nameSearchFor(c.get('corpus'), parsed.query))
})

/** Free text read as a typed query by the rule-based parser; nothing is ranked here. */
app.get('/api/search/parse', authGuard, withCorpus, (c) => {
  const text = parseTextParam(c.req.query('q'))
  if (!text.ok) return c.json({ error: text.error }, 400)
  return c.json(textParseFor(c.get('corpus'), text.value))
})

/**
 * A typed query ("like X, but less Y, for summer days"): the anchor resolved by
 * name or slug, its vector shifted by the adjustments and context, the filtered
 * corpus ranked against it. Ambiguous or unknown anchors come back as a status.
 */
app.post('/api/search', authGuard, withCorpus, async (c) => {
  const body: unknown = await c.req.json().catch(() => null)
  const parsed = parseQueryBody(body)
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)
  return c.json(queryFor(c.get('corpus'), parsed.query))
})

app.get('/api/perfumes/:slug', authGuard, withCorpus, (c) => {
  const slug = c.req.param('slug')
  const detail = c.get('corpus').detailBySlug.get(slug)
  if (!detail) return c.json({ error: 'unknown fragrance', slug }, 404)
  return c.json(detail)
})

/** Every placed perfume's fresh↔warm / clean↔sensual position, for the scent map. */
app.get('/api/map', authGuard, withCorpus, (c) => c.json(mapFor(c.get('corpus'))))

/** The values each similarity filter can take in the corpus, most common first. */
app.get('/api/similarity/facets', authGuard, withCorpus, (c) =>
  c.json(facetsOf(c.get('corpus').dataset.vectors)),
)

/**
 * Neighbours of `base` (a slug), best first, each with its family pigment and a
 * structured explanation: shared traits and their share of the score, how the
 * neighbour differs, and where either side's data is thin. Optional
 * `family`, `accord`, `note`, `concentration` narrow the candidates first;
 * `candidates` counts what passed them.
 */
app.get('/api/similarity', authGuard, withCorpus, (c) => {
  const base = c.req.query('base')
  if (!base) return c.json({ error: 'missing ?base=<slug>' }, 400)
  const corpus = c.get('corpus')
  const baseVec = corpus.vectorBySlug.get(base)
  if (!baseVec) return c.json({ error: 'unknown fragrance', base }, 404)
  const parsed = parseFilter(c.req.query())
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)

  const ranked = rankSimilar(
    base,
    corpus.dataset.perfumes,
    undefined,
    corpus.dataset,
    filterPredicate(parsed.filter),
  )
  const rows = ranked
    .slice(0, NEIGHBOUR_LIMIT)
    .flatMap(({ perfume, result }) => {
      const cand = corpus.vectorBySlug.get(perfume.id)
      if (!cand) return []
      return [
        {
          slug: perfume.id,
          name: perfume.name,
          brand: perfume.brand,
          concentration: perfume.concentration,
          releaseYear: perfume.releaseYear,
          family: cand.family,
          score: result.score,
          raw: result.raw,
          penalty: result.penalty,
          components: result.components,
          explanation: explainMatch(baseVec, cand),
        },
      ]
    })

  return c.json({
    base,
    baseName: baseVec.perfume.name,
    filter: parsed.filter,
    candidates: ranked.length,
    count: rows.length,
    rows,
  })
})

/**
 * The caller's taste profile from the ratings and wishlist the SPA read under RLS:
 * liked and disliked accords with the user's own perfumes behind each, the lean
 * on both axes, and "for you": unrated perfumes ranked against the taste. Below
 * MIN_RATINGS only the count and `needed` come back.
 */
app.post('/api/profile', authGuard, withCorpus, async (c) => {
  const body: unknown = await c.req.json().catch(() => null)
  const parsed = parseProfileRequest(body)
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)
  const { vectorBySlug, dataset } = c.get('corpus')
  const { ratings, wishlist, wardrobe } = parsed.request
  const lookup = (slug: string) => vectorBySlug.get(slug)
  return c.json(tasteProfile(ratings, wishlist, lookup, dataset.vectors, wardrobe))
})

/**
 * Season and occasion patterns from the wear logs the SPA read under RLS. Below
 * MIN_WEARS, or for a bucket below MIN_BUCKET_WEARS, no pattern comes back.
 */
app.post('/api/insights', authGuard, withCorpus, async (c) => {
  const body: unknown = await c.req.json().catch(() => null)
  const parsed = parseInsightsRequest(body)
  if (!parsed.ok) return c.json({ error: parsed.error }, 400)
  const { vectorBySlug } = c.get('corpus')
  return c.json(wearInsights(parsed.wears, (slug) => vectorBySlug.get(slug)))
})

/** Corpus data-quality report for the admin review page; 403 for anyone but an admin. */
app.get('/api/admin/review', authGuard, adminOnly, async (c) => {
  const token = c.get('accessToken')
  if (!token) return c.json({ error: 'unauthorized' }, 401)
  try {
    return c.json(reviewCorpus(await fetchReviewRows(token)))
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    console.error(`admin review failed: ${detail}`)
    return c.json({ error: 'review unavailable', detail }, 503)
  }
})

export type ApiApp = typeof app
