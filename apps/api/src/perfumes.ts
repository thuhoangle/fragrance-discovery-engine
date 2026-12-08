import type { PigmentFamily } from '@fde/domain'
import type { PerfumeDetail } from './corpus'

export const MAX_SLUGS = 50

/** The card-sized view of a perfume: no notes or accords. */
export interface PerfumeSummary {
  slug: string
  name: string
  brand: string
  concentration: string | null
  releaseYear: number | null
  family: PigmentFamily | null
}

export type SlugsParse = { ok: true; slugs: string[] } | { ok: false; error: string }

/** `?slugs=a,b,c` → trimmed, de-duplicated slugs in request order, at most MAX_SLUGS. */
export function parseSlugs(raw: string | undefined): SlugsParse {
  const slugs = [...new Set((raw ?? '').split(',').map((s) => s.trim()).filter(Boolean))]
  if (slugs.length === 0) return { ok: false, error: 'missing ?slugs=<slug>,<slug>' }
  if (slugs.length > MAX_SLUGS) {
    return { ok: false, error: `too many slugs: ${slugs.length}, the limit is ${MAX_SLUGS}` }
  }
  return { ok: true, slugs }
}

/**
 * Summaries for the requested slugs, in request order. A slug the corpus does not
 * hold (unknown, or a merged copy, since the corpus only loads active rows) goes
 * to `missing` instead.
 */
export function summariesFor(
  detailBySlug: ReadonlyMap<string, PerfumeDetail>,
  slugs: string[],
): { perfumes: PerfumeSummary[]; missing: string[] } {
  const perfumes: PerfumeSummary[] = []
  const missing: string[] = []
  for (const slug of slugs) {
    const detail = detailBySlug.get(slug)
    if (!detail) {
      missing.push(slug)
      continue
    }
    const { name, brand, concentration, releaseYear, family } = detail
    perfumes.push({ slug, name, brand, concentration, releaseYear, family })
  }
  return { perfumes, missing }
}
