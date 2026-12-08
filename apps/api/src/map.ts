import { mapPosition, valueExtent, type PigmentFamily } from '@fde/domain'
import type { Corpus, PerfumeDetail } from './corpus'

export interface MapPoint {
  slug: string
  name: string
  brand: string
  family: PigmentFamily | null
  /** −1 fresh … +1 warm */
  freshWarm: number
  /** −1 soapy … +1 skin-like */
  cleanSensual: number
}

export interface MapPayload {
  points: MapPoint[]
  /** min and max of each axis over the placed points */
  extent: { freshWarm: [number, number]; cleanSensual: [number, number] }
  /** perfumes left off the map because no accord loads on one of the axes */
  unplaced: number
}

const round3 = (value: number) => Math.round(value * 1000) / 1000

/** Pure: every perfume in the corpus that has a map position, in corpus order. */
export function buildMap(details: Iterable<PerfumeDetail>): MapPayload {
  const points: MapPoint[] = []
  let unplaced = 0
  for (const { slug, name, brand, family, accords } of details) {
    const position = mapPosition(accords)
    if (!position) {
      unplaced += 1
      continue
    }
    points.push({
      slug,
      name,
      brand,
      family,
      freshWarm: round3(position.freshWarm),
      cleanSensual: round3(position.cleanSensual),
    })
  }
  if (points.length === 0) throw new Error('no perfume in the corpus has a map position')
  return {
    points,
    extent: {
      freshWarm: valueExtent(points.map((p) => p.freshWarm)),
      cleanSensual: valueExtent(points.map((p) => p.cleanSensual)),
    },
    unplaced,
  }
}

const cache = new WeakMap<Corpus, MapPayload>()

/** The map for a loaded corpus, built once per corpus (the corpus itself is cached per cold start). */
export function mapFor(corpus: Corpus): MapPayload {
  let payload = cache.get(corpus)
  if (!payload) {
    payload = buildMap(corpus.detailBySlug.values())
    cache.set(corpus, payload)
  }
  return payload
}
