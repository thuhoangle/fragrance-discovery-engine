import type { MapApi, MapPointApi } from '@/lib/api'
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
