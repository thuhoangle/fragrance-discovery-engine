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

const NEIGHBOUR_BASE = {
  concentration: 'edp',
  family: 'woods',
  penalty: 1,
  components: { accords: 0.8, notes: 0.5, family: 1, dims: 0.9 },
}

/** Aventus's neighbours as the API ranks them, explanations included. */
export const AVENTUS_NEIGHBOURS: SimilarApi['rows'] = [
  {
    ...NEIGHBOUR_BASE,
    slug: 'club-de-nuit-intense-man-armaf',
    name: 'Club de Nuit Intense Man',
    brand: 'Armaf',
    releaseYear: 2015,
    score: 0.78,
    raw: 0.78,
    explanation: {
      shares: {
        notes: [
          { name: 'birch', share: 0.21 },
          { name: 'pineapple', share: 0.12 },
        ],
        accords: ['fruity', 'woody'],
        noteShare: 0.36,
        accordShare: 0.26,
      },
      differs: {
        dims: [{ axis: 'freshWarm', delta: 0.3, label: 'warmer' }],
        adds: [{ kind: 'accord', name: 'leather' }],
        lacks: [{ kind: 'note', name: 'oakmoss' }],
      },
      dataNotes: [],
    },
  },
  {
    ...NEIGHBOUR_BASE,
    slug: 'explorer-montblanc',
    name: 'Explorer',
    brand: 'Montblanc',
    releaseYear: 2019,
    score: 0.52,
    raw: 0.58,
    penalty: 0.9,
    explanation: {
      shares: { notes: [], accords: ['woody'], noteShare: 0, accordShare: 0.14 },
      differs: {
        dims: [{ axis: 'cleanSensual', delta: -0.25, label: 'cleaner' }],
        adds: [],
        lacks: [{ kind: 'accord', name: 'fruity' }],
      },
      dataNotes: [{ side: 'candidate', reason: 'few-notes', noteCount: 3 }],
    },
  },
]

export function similarFor(slug: string): SimilarApi {
  const base = CORPUS.find((p) => p.api.slug === slug)
  const rows = slug === AVENTUS.api.slug ? AVENTUS_NEIGHBOURS : []
  return { base: slug, baseName: base?.api.name ?? slug, count: rows.length, rows }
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
