// Hono app — routes shared by local dev and the Vercel handler.
// Slice ② skeleton: only health + one domain-exercising route. No LLM,
// embeddings, or auth yet (those arrive with ③/④ and the API responsibilities
// in docs/plan.md: "only what must not run in the browser").

import { Hono } from 'hono'
import { rankSimilar, SEED } from '@fde/domain'

export const app = new Hono()

app.get('/api/health', (c) =>
  c.json({ ok: true, service: 'fragrance-discovery', slice: 'm0-②' }),
)

/** Stub similarity: ranks the seed corpus against a base fragrance from the domain package. */
app.get('/api/similarity', (c) => {
  const base = c.req.query('base') ?? 'sycomore'
  const hasBase = SEED.some((p) => p.id === base)
  if (!hasBase) {
    return c.json({ base, error: 'unknown fragrance', available: SEED.map((p) => p.id) }, 404)
  }
  const rows = rankSimilar(base, SEED).slice(0, 10).map(({ perfume, result }) => ({
    id: perfume.id,
    name: perfume.name,
    brand: perfume.brand,
    score: result.score,
    raw: result.raw,
    penalty: result.penalty,
    components: result.components,
  }))
  return c.json({ base, count: rows.length, rows })
})

// Routes beyond built-in types annotated for the Hono context
export type ApiApp = typeof app