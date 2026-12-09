import type { WearInput } from '@fde/domain'

/** Years of daily wears; it only bounds the work one request can ask for. */
export const MAX_WEARS = 5000
const MAX_SLUG_LENGTH = 200
const MAX_LABEL_LENGTH = 40

export type InsightsParse = { ok: true; wears: WearInput[] } | { ok: false; error: string }

const isLabel = (x: unknown): x is string | null =>
  x === null || (typeof x === 'string' && x.length > 0 && x.length <= MAX_LABEL_LENGTH)

/**
 * `{ wears: [{ slug, season, occasion }] }` from the SPA, which reads the user's
 * wear logs under RLS. Season and occasion are free text in the table, so any
 * short label (or null) is accepted; the body only shapes the caller's own answer.
 */
export function parseInsightsRequest(body: unknown): InsightsParse {
  const wears = (body as { wears?: unknown } | null)?.wears
  if (!Array.isArray(wears)) return { ok: false, error: 'wears must be an array' }
  if (wears.length > MAX_WEARS) return { ok: false, error: `more than ${MAX_WEARS} wears` }
  const out: WearInput[] = []
  for (const entry of wears as unknown[]) {
    const { slug, season = null, occasion = null } = (entry ?? {}) as Record<string, unknown>
    if (typeof slug !== 'string' || slug.length === 0 || slug.length > MAX_SLUG_LENGTH) {
      return { ok: false, error: 'each wear needs a slug' }
    }
    if (!isLabel(season) || !isLabel(occasion)) {
      return { ok: false, error: `season and occasion for ${slug} must be short text or null` }
    }
    out.push({ id: slug, season, occasion })
  }
  return { ok: true, wears: out }
}
