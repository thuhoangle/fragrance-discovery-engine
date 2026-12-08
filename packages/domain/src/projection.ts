import { AXIS_LOADINGS } from './features'

export type MapAxis = keyof typeof AXIS_LOADINGS

export interface WeightedAccord {
  name: string
  strength: number | null
}

/** Each axis in [-1, 1]: freshWarm −1 fresh … +1 warm; cleanSensual −1 soapy … +1 skin. */
export interface MapPosition {
  freshWarm: number
  cleanSensual: number
}

const UNKNOWN_STRENGTH = 0.5

/**
 * Strength-weighted mean of the axis loadings of the accords that load on it.
 * `buildFeatures` uses presence only (its `dims` feed similarity); the map weighs
 * by strength because presence-only means put 466 of 775 corpus perfumes on a
 * spot shared with another, and strengths cut that to 72.
 */
export function axisValue(accords: readonly WeightedAccord[], axis: MapAxis): number | null {
  const loadings: Readonly<Record<string, number>> = AXIS_LOADINGS[axis]
  let sum = 0
  let weight = 0
  for (const { name, strength } of accords) {
    const loading = loadings[name]
    if (loading === undefined) continue
    const s = strength ?? UNKNOWN_STRENGTH
    sum += s * loading
    weight += s
  }
  return weight > 0 ? sum / weight : null
}

/** Null when either axis has no loaded accord: such a perfume has no place on the map. */
export function mapPosition(accords: readonly WeightedAccord[]): MapPosition | null {
  const freshWarm = axisValue(accords, 'freshWarm')
  const cleanSensual = axisValue(accords, 'cleanSensual')
  if (freshWarm === null || cleanSensual === null) return null
  return { freshWarm, cleanSensual }
}

/** [min, max] of `values`: the range the map's scales fit, so no point is clamped onto the frame. */
export function valueExtent(values: readonly number[]): [number, number] {
  if (values.length === 0) throw new Error('valueExtent needs at least one value')
  let lo = Infinity
  let hi = -Infinity
  for (const value of values) {
    lo = Math.min(lo, value)
    hi = Math.max(hi, value)
  }
  return [lo, hi]
}
