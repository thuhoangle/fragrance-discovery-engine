import { select, type Selection } from 'd3-selection'
import type { Transition } from 'd3-transition'
import 'd3-transition'
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { MapSize } from '@/lib/scent-map'
import type { Spot } from '@/lib/map-nav'

export const MAX_ZOOM = 12
const STEP = 1.6
// Under the 300 ms UI ceiling; keyboard moves skip the ease entirely.
const EASE_MS = 250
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

interface Pinch {
  start: ZoomTransform
  mid: Point
  distance: number
}

type Point = [number, number]

function touchPoints(event: TouchEvent, svg: SVGSVGElement): [Point, Point] | null {
  const [a, b] = [event.touches[0], event.touches[1]]
  if (!a || !b) return null
  const box = svg.getBoundingClientRect()
  return [
    [a.clientX - box.left, a.clientY - box.top],
    [b.clientX - box.left, b.clientY - box.top],
  ]
}

/** The transform that keeps the start pinch's base point under the fingers' new midpoint. */
export function pinchTransform(
  pinch: Pinch,
  mid: Point,
  distance: number,
): ZoomTransform {
  const k = Math.min(MAX_ZOOM, Math.max(1, pinch.start.k * (distance / pinch.distance)))
  const [bx, by] = pinch.start.invert(pinch.mid)
  return zoomIdentity.translate(mid[0] - bx * k, mid[1] - by * k).scale(k)
}

/**
 * Touch: one finger is left to the browser so the page scrolls past the map; two
 * fingers pan and pinch. d3-zoom only knows one-finger pan, so touch is handled here
 * and d3's own touch listeners are filtered out.
 */
function useTwoFingerTouch(
  svgRef: RefObject<SVGSVGElement | null>,
  behavior: RefObject<ZoomBehavior<SVGSVGElement, unknown> | null>,
  size: MapSize,
) {
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || size.width === 0) return
    const bounds: [[number, number], [number, number]] = [
      [0, 0],
      [size.width, size.height],
    ]
    let pinch: Pinch | null = null
    const read = (event: TouchEvent) => {
      const points = touchPoints(event, svg)
      if (!points) return null
      const [[ax, ay], [bx, by]] = points
      const mid: Point = [(ax + bx) / 2, (ay + by) / 2]
      return { mid, distance: Math.max(1, Math.hypot(bx - ax, by - ay)) }
    }
    const onStart = (event: TouchEvent) => {
      const at = read(event)
      if (!at) {
        pinch = null
        return
      }
      // Land any eased zoom first, or the pinch starts from a frame the ease then overwrites.
      select(svg).interrupt()
      pinch = { start: zoomTransformOf(svg), ...at }
    }
    const onMove = (event: TouchEvent) => {
      const z = behavior.current
      const at = read(event)
      // Once the browser has taken a one-finger scroll, a late second finger can't cancel it.
      if (!pinch || !at || !z || !event.cancelable) return
      event.preventDefault()
      const next = z.constrain()(pinchTransform(pinch, at.mid, at.distance), bounds, bounds)
      z.transform(select(svg), next)
    }
    // A third finger lifting the first leaves a new pair: measure from it, not the old one.
    const onEnd = (event: TouchEvent) => onStart(event)
    svg.addEventListener('touchstart', onStart, { passive: true })
    svg.addEventListener('touchmove', onMove, { passive: false })
    svg.addEventListener('touchend', onEnd)
    svg.addEventListener('touchcancel', onEnd)
    return () => {
      svg.removeEventListener('touchstart', onStart)
      svg.removeEventListener('touchmove', onMove)
      svg.removeEventListener('touchend', onEnd)
      svg.removeEventListener('touchcancel', onEnd)
    }
  }, [svgRef, behavior, size.width, size.height])
}

function zoomTransformOf(svg: SVGSVGElement): ZoomTransform {
  return (svg as SVGSVGElement & { __zoom?: ZoomTransform }).__zoom ?? zoomIdentity
}

/**
 * d3-zoom on the map's <svg>: ctrl/⌘ + wheel and two-finger pinch zoom, drag pans,
 * shift is left free for the brush. The transform lives in React state; only the wrapping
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
      // useTwoFingerTouch owns touch; d3's listeners would swallow swipes during an ease.
      .touchable(false)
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
  useTwoFingerTouch(svgRef, behavior, size)

  const run = useCallback(
    (apply: (z: ZoomBehavior<SVGSVGElement, unknown>, svg: SVGSVGElement) => void) => {
      const svg = svgRef.current
      const z = behavior.current
      if (svg && z) apply(z, svg)
    },
    [svgRef],
  )
  type Target = Selection<SVGSVGElement, unknown, null, undefined>
  type EasedTarget = Transition<SVGSVGElement, unknown, null, undefined>
  /** The svg to move: eased for a pointer press, landed at once for a key or reduced motion. */
  const target = useCallback(
    (svg: SVGSVGElement, eased: boolean): Target | EasedTarget => {
      const selection = select(svg)
      if (eased && !reduced) return selection.transition().duration(EASE_MS).ease(easeWax)
      selection.interrupt()
      return selection
    },
    [reduced],
  )

  const zoomBy = useCallback(
    (factor: number, eased: boolean) => run((z, svg) => z.scaleBy(target(svg, eased), factor)),
    [run, target],
  )
  const reset = useCallback(
    (eased: boolean) => run((z, svg) => z.transform(target(svg, eased), zoomIdentity)),
    [run, target],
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
      // Only arrow keys reveal, so the pan lands at once.
      run((z, svg) => z.translateTo(target(svg, false), spot.x, spot.y))
    },
    [run, target, transform, size.width, size.height],
  )

  return {
    transform,
    zoomIn: () => zoomBy(STEP, true),
    zoomOut: () => zoomBy(1 / STEP, true),
    reset: () => reset(true),
    keys: {
      zoomIn: () => zoomBy(STEP, false),
      zoomOut: () => zoomBy(1 / STEP, false),
      reset: () => reset(false),
    },
    reveal,
  }
}

export type MapZoom = ReturnType<typeof useMapZoom>
