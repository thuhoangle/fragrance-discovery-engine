import { select } from 'd3-selection'
import 'd3-transition'
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { MapSize } from '@/lib/scent-map'
import type { Spot } from '@/lib/map-nav'

export const MAX_ZOOM = 12
const STEP = 1.6
const EASE_MS = 450
// The design's "wax" curve, cubic-bezier(.22, 1, .36, 1), is close to a quintic ease-out.
const easeWax = (t: number) => 1 - (1 - t) ** 5

export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const onChange = () => setReduced(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/**
 * d3-zoom on the map's <svg>: ctrl/⌘ + wheel and pinch zoom, drag pans, shift
 * is left free for the brush. The transform lives in React state; only the wrapping
 * <g> reads it, so a pan frame re-renders one attribute, not every dot.
 * Programmatic moves ease unless the user prefers reduced motion.
 */
export function useMapZoom(svgRef: RefObject<SVGSVGElement | null>, size: MapSize) {
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity)
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || size.width === 0) return
    const bounds: [[number, number], [number, number]] = [
      [0, 0],
      [size.width, size.height],
    ]
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .extent(bounds)
      .translateExtent(bounds)
      // d3's default 0 turns a click with a pixel of jitter into a cancelled pan.
      .clickDistance(4)
      .filter((event: MouseEvent | WheelEvent | TouchEvent) => {
        if (event.shiftKey) return false
        // A plain wheel scrolls the page; ctrl/⌘ + wheel (and trackpad pinch) zooms.
        if (event.type === 'wheel') return event.ctrlKey || event.metaKey
        return !('button' in event) || event.button === 0
      })
      .on('zoom', (event: { transform: ZoomTransform }) => setTransform(event.transform))
    select(svg).call(z).on('dblclick.zoom', null)
    behavior.current = z
    return () => {
      select(svg).interrupt().on('.zoom', null)
      behavior.current = null
    }
  }, [svgRef, size.width, size.height])

  const run = useCallback(
    (apply: (z: ZoomBehavior<SVGSVGElement, unknown>, svg: SVGSVGElement) => void) => {
      const svg = svgRef.current
      const z = behavior.current
      if (svg && z) apply(z, svg)
    },
    [svgRef],
  )
  const duration = reduced ? 0 : EASE_MS

  const zoomBy = useCallback(
    (factor: number) =>
      run((z, svg) => z.scaleBy(select(svg).transition().duration(duration).ease(easeWax), factor)),
    [run, duration],
  )
  const reset = useCallback(
    () => run((z, svg) => z.transform(select(svg).transition().duration(duration).ease(easeWax), zoomIdentity)),
    [run, duration],
  )
  /** Pan so a base-space point is on screen; leaves it alone when it already is. */
  const reveal = useCallback(
    (spot: Spot) => {
      const sx = transform.applyX(spot.x)
      const sy = transform.applyY(spot.y)
      const margin = 40
      const visible =
        sx >= margin && sx <= size.width - margin && sy >= margin && sy <= size.height - margin
      if (visible) return
      run((z, svg) => z.translateTo(select(svg).transition().duration(duration).ease(easeWax), spot.x, spot.y))
    },
    [run, duration, transform, size.width, size.height],
  )

  return {
    transform,
    zoomIn: () => zoomBy(STEP),
    zoomOut: () => zoomBy(1 / STEP),
    reset,
    reveal,
  }
}

export type MapZoom = ReturnType<typeof useMapZoom>
