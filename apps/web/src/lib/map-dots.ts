import type { PigmentFamily } from '@fde/domain'
import type { PerfumeCard } from '@/lib/perfume-list'

export interface MapPlacement {
  slug: string
  /** percent of the map width */
  x: number
  /** percent of the map height */
  y: number
}

export interface MapDot {
  slug: string
  name: string
  family: PigmentFamily | null
  x: number
  y: number
}

// Hand-placed until M4 derives the fresh↔warm / soapy↔skin axes from the corpus.
export const MAP_PLACEMENTS: readonly MapPlacement[] = [
  { slug: 'santal-33-le-labo', x: 62, y: 30 },
  { slug: 'baccarat-rouge-540-maison-francis-kurkdjian', x: 74, y: 22 },
  { slug: 'la-vie-est-belle-lancome', x: 24, y: 60 },
  { slug: 'sauvage-dior', x: 34, y: 72 },
  { slug: 'black-opium-yves-saint-laurent', x: 44, y: 52 },
  { slug: 'shalimar-lessence-guerlain', x: 18, y: 34 },
  { slug: 'terre-dhermes-eau-intense-vetiver-hermes', x: 55, y: 66 },
  { slug: 'aventus-creed', x: 68, y: 48 },
  { slug: 'tam-dao-diptyque', x: 63, y: 16 },
  { slug: 'flowerbomb-viktor-rolf', x: 30, y: 44 },
]

export const MAP_SLUGS = MAP_PLACEMENTS.map((p) => p.slug)

/** Join placements with corpus perfumes; a placement the corpus did not return is dropped. */
export function placeDots(placements: readonly MapPlacement[], perfumes: PerfumeCard[]): MapDot[] {
  const bySlug = new Map(perfumes.map((p) => [p.slug, p]))
  return placements.flatMap(({ slug, x, y }) => {
    const perfume = bySlug.get(slug)
    return perfume ? [{ slug, name: perfume.name, family: perfume.family, x, y }] : []
  })
}
