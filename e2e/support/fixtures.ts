import type { fetchFacets, PerfumeApi, PerfumesApi, SimilarApi } from '@/lib/api'

// e2e resolves the web app's modules, not the workspace package, so derive the domain types.
type PerfumeFilter = SimilarApi['filter']
type Facets = Awaited<ReturnType<typeof fetchFacets>>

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

type SimilarRowApi = SimilarApi['rows'][number]

/** A stand-in for the domain filter, over what a row carries (shared and added traits). */
function rowMatches(row: SimilarRowApi, filter: PerfumeFilter): boolean {
  const { shares, differs } = row.explanation
  const added = differs.adds.filter((t) => t.kind === 'accord').map((t) => t.name)
  const accords = [...shares.accords, ...added]
  const concentration = filter.concentration?.toLowerCase()
  const notes = shares.notes.map((n) => n.name)
  return (
    (!filter.family || row.family === filter.family) &&
    (!concentration || row.concentration?.toLowerCase() === concentration) &&
    (!filter.accord || accords.includes(filter.accord)) &&
    (!filter.note || notes.includes(filter.note.trim().toLowerCase()))
  )
}

export function similarFor(slug: string, filter: PerfumeFilter = {}): SimilarApi {
  const base = CORPUS.find((p) => p.api.slug === slug)
  const all = slug === AVENTUS.api.slug ? AVENTUS_NEIGHBOURS : []
  const rows = all.filter((row) => rowMatches(row, filter))
  return {
    base: slug,
    baseName: base?.api.name ?? slug,
    filter,
    candidates: rows.length,
    count: rows.length,
    rows,
  }
}

export const FACETS: Facets = {
  families: [{ value: 'woods', count: 2 }],
  accords: [
    { value: 'woody', count: 2 },
    { value: 'fruity', count: 1 },
    { value: 'leather', count: 1 },
  ],
  concentrations: [{ value: 'edp', count: 2 }],
  notes: [
    { value: 'birch', count: 1 },
    { value: 'pineapple', count: 1 },
  ],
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
