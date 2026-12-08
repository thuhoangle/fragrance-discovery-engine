import type { PerfumeApi, PerfumesApi, SimilarApi } from '@/lib/api'

/** One corpus perfume as both the API serves it and the reference tables hold it. */
export interface CorpusPerfume {
  id: string
  api: PerfumeApi
  /** `families.name`: the display label, as the wardrobe embed returns it */
  familyLabel: string
}

export const AVENTUS: CorpusPerfume = {
  id: '00000000-0000-4000-8000-00000000a001',
  familyLabel: 'Woods',
  api: {
    slug: 'aventus-creed',
    name: 'Aventus',
    brand: 'Creed',
    concentration: 'edp',
    releaseYear: 2010,
    family: 'woods',
    notes: {
      top: ['Pineapple', 'Bergamot'],
      middle: ['Birch'],
      base: ['Musk', 'Oakmoss'],
      unspecified: [],
    },
    accords: [
      { name: 'woody', strength: 0.95 },
      { name: 'fruity', strength: 0.7 },
    ],
  },
}

export const CORPUS: readonly CorpusPerfume[] = [AVENTUS]

export function similarFor(slug: string): SimilarApi {
  const base = CORPUS.find((p) => p.api.slug === slug)
  return { base: slug, baseName: base?.api.name ?? slug, count: 0, rows: [] }
}

export function perfumesFor(slugs: string[]): PerfumesApi {
  const found = CORPUS.filter((p) => slugs.includes(p.api.slug))
  return {
    perfumes: found.map(({ api }) => ({
      slug: api.slug,
      name: api.name,
      brand: api.brand,
      concentration: api.concentration,
      releaseYear: api.releaseYear,
      family: api.family,
    })),
    missing: slugs.filter((slug) => !found.some((p) => p.api.slug === slug)),
  }
}
