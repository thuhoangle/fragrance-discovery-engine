// Hono app — routes shared by local dev and the Vercel handler.
// Slice ② built health + a domain-exercising similarity route; the auth guard
// verifies a real Supabase JWT since slice ④ (see auth.ts). The similarity
// route computes entirely in `@fde/domain`, so only what must not run in the
// browser ever reaches the server (per docs/plan.md).

import { Hono } from 'hono'
import { authGuard, type ApiEnv } from './auth'
import { buildFeatures, rankSimilar, sharedGround, SEED } from '@fde/domain'

export const app = new Hono<ApiEnv>()

// Feature dataset is deterministic per-seed; build once, index vectors by id.
const dataset = buildFeatures(SEED)
const vectorById = new Map(dataset.vectors.map((v) => [v.perfume.id, v]))

app.get('/api/health', (c) =>
  c.json({ ok: true, service: 'fragrance-discovery', slice: 'm0-②' }),
)

/**
 * Similarity, ranked best-first. Guards behind the real Supabase JWT
 * verification (slice ④ authGuard), returns each neighbor's family accord + a
 * "why they match" chip list derived from the domain's shared traits it
 * highlights — so the SPA maps straight to its Similar panel instead of
 * re-deriving math it never did.
 */
app.get('/api/similarity', authGuard, (c) => {
  const base = c.req.query('base') ?? 'sycomore'
  const baseVec = vectorById.get(base)
  if (!baseVec) {
    return c.json({ base, error: 'unknown fragrance', available: SEED.map((p) => p.id) }, 404)
  }

  const rows = rankSimilar(base, SEED)
    .slice(0, 10)
    .map(({ perfume, result }) => {
      const cand = vectorById.get(perfume.id)
      const shared = cand ? sharedGround(baseVec, cand) : { accords: [], notes: [] }
      const why = [
        ...shared.accords.map((a) => `both ${a}`),
        ...shared.notes.map((n) => `${n} in both`),
      ].slice(0, 4)
      return {
        id: perfume.id,
        name: perfume.name,
        brand: perfume.brand,
        concentration: perfume.concentration,
        releaseYear: perfume.releaseYear,
        family: cand?.family,
        score: result.score,
        raw: result.raw,
        penalty: result.penalty,
        components: result.components,
        why,
      }
    })

  return c.json({
    base,
    baseName: baseVec.perfume.name,
    count: rows.length,
    rows,
  })
})

// Routes beyond built-in types annotated for the Hono context
export type ApiApp = typeof app
