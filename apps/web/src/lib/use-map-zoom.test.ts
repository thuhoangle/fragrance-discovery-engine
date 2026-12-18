import { zoomIdentity } from 'd3-zoom'
import { describe, expect, it } from 'vitest'
import { MAX_ZOOM, pinchTransform } from '@/lib/use-map-zoom'

describe('pinchTransform', () => {
  const start = { start: zoomIdentity, mid: [100, 100] as [number, number], distance: 50 }

  it('zooms around the pinch midpoint, keeping the point under the fingers', () => {
    const t = pinchTransform(start, [100, 100], 100)
    expect(t.k).toBe(2)
    expect(t.apply([100, 100])).toEqual([100, 100])
  })

  it('pans by the midpoint delta when the fingers keep their distance', () => {
    const t = pinchTransform(start, [130, 80], 50)
    expect(t.k).toBe(1)
    expect([t.x, t.y]).toEqual([30, -20])
  })

  it('clamps the scale to the map limits', () => {
    expect(pinchTransform(start, [100, 100], 5).k).toBe(1)
    expect(pinchTransform(start, [100, 100], 5000).k).toBe(MAX_ZOOM)
  })

  it('continues from an existing zoom', () => {
    const zoomed = { ...start, start: zoomIdentity.translate(-100, -100).scale(2) }
    const t = pinchTransform(zoomed, [100, 100], 100)
    expect(t.k).toBe(4)
    expect(t.apply(zoomed.start.invert([100, 100]))).toEqual([100, 100])
  })
})
