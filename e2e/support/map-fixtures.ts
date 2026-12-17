import type { MapApi, MapPointApi, PerfumeApi } from '@/lib/api'
import { CORPUS } from './fixtures'

const extra = (slug: string, name: string, family: string, freshWarm: number, cleanSensual: number) =>
  ({ slug, name, brand: 'E2E House', family, freshWarm, cleanSensual }) satisfies MapPointApi

/** The corpus perfumes plus map-only points spread over the four corners. */
export const MAP: MapApi = {
  points: [
    ...CORPUS.map(({ api }) => ({
      slug: api.slug,
      name: api.name,
      brand: api.brand,
      family: api.family,
      freshWarm: 0.05,
      cleanSensual: 0.1,
    })),
    extra('sea-salt-e2e', 'Sea Salt', 'fresh', -0.55, -0.45),
    extra('amber-skin-e2e', 'Amber Skin', 'amber', 0.6, 0.5),
    extra('soap-bar-e2e', 'Soap Bar', 'whiteflower', 0.4, -0.4),
    extra('lime-skin-e2e', 'Lime Skin', 'citrus', -0.5, 0.45),
  ],
  extent: { freshWarm: [-0.55, 0.6], cleanSensual: [-0.45, 0.5] },
  unplaced: 0,
}

const detail = (point: MapPointApi, over: Pick<PerfumeApi, 'notes' | 'accords'>): PerfumeApi => ({
  slug: point.slug,
  name: point.name,
  brand: point.brand,
  concentration: 'edp',
  releaseYear: 2020,
  family: point.family,
  ...over,
})

const point = (slug: string) => {
  const found = MAP.points.find((p) => p.slug === slug)
  if (!found) throw new Error(`no map fixture ${slug}`)
  return found
}

/** Detail pages for two map-only points, so the compare view has two perfumes to set side by side. */
export const MAP_DETAILS: readonly PerfumeApi[] = [
  detail(point('sea-salt-e2e'), {
    notes: { top: ['Bergamot', 'Sea Salt'], middle: ['Rose'], base: ['Musk'], unspecified: [] },
    accords: [
      { name: 'aquatic', strength: 0.9 },
      { name: 'citrus', strength: 0.7 },
      { name: 'fresh', strength: 0.6 },
      { name: 'woody', strength: 0.3 },
    ],
  }),
  detail(point('amber-skin-e2e'), {
    notes: { top: ['Saffron'], middle: ['Turkish Rose'], base: ['Amber', 'Musk'], unspecified: [] },
    accords: [
      { name: 'oriental', strength: 0.95 },
      { name: 'animal', strength: 0.7 },
      { name: 'woody', strength: 0.6 },
    ],
  }),
]

const PERF_PIGMENTS = [
  'woods',
  'citrus',
  'floral',
  'fruity',
  'spices',
  'leather',
  'gourmand',
  'fresh',
]

/** The fixture map plus `count` seeded random dots: seed size is ~781 active perfumes. */
export function seedSizedMap(count: number): MapApi {
  let state = 7
  const random = () => {
    state = (state * 48_271) % 2_147_483_647
    return state / 2_147_483_647
  }
  const filler = Array.from({ length: count }, (_, i) =>
    extra(
      `perf-${i}`,
      `Perf ${i}`,
      PERF_PIGMENTS[i % PERF_PIGMENTS.length] ?? 'woods',
      random() * 2 - 1,
      random() * 2 - 1,
    ),
  )
  return {
    points: [...MAP.points, ...filler],
    extent: { freshWarm: [-1, 1], cleanSensual: [-1, 1] },
    unplaced: 0,
  }
}
