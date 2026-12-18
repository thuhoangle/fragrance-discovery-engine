import { FAMILY_BY_ID } from '@fde/domain'
import { Link, useNavigate } from '@tanstack/react-router'
import type { ZoomTransform } from 'd3-zoom'
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { QuietLink } from '@/components/quiet-link'
import type { MapApi } from '@/lib/api'
import {
  buildIndex,
  nextInDirection,
  pointAt,
  pointsInCircle,
  pointsInRect,
  type Direction,
  type Spot,
} from '@/lib/map-nav'
import { placePoints, type MapMark, type MapSize, type PlacedPoint } from '@/lib/scent-map'
import { MAX_ZOOM, useMapZoom, type MapZoom } from '@/lib/use-map-zoom'
import { cn } from '@/lib/utils'

export const MAP_HEIGHT = 480

/** How to drive the plot. The loading state draws it too, so the legend below never moves. */
export function MapKeys() {
  return (
    <p id="map-keys" className="mt-3 text-micro uppercase tracking-[0.18em] text-stone-night">
      <span className="pointer-coarse:hidden">
        drag to pan · ctrl/⌘ + scroll to zoom · shift-drag to gather a region · click empty
        space to see what lives there · arrow keys move between perfumes, enter opens
      </span>
      <span className="hidden pointer-coarse:inline">
        two fingers to move or pinch-zoom · one finger scrolls the page · tap a dot to see it
      </span>
    </p>
  )
}
/** Screen pixels: how close the pointer must be to a dot, and the size of a clicked region. */
const HIT_RADIUS = 10
const REGION_RADIUS = 40
const BRUSH_MIN = 6

const AXIS_LABEL =
  'pointer-events-none absolute text-micro uppercase tracking-[0.26em] text-paper/65'

const ARROWS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
}

export const MARK_COPY: Record<MapMark, string> = {
  have: 'in your wardrobe',
  want: 'on your wishlist',
}

export const familyLabel = (point: PlacedPoint) =>
  point.family ? FAMILY_BY_ID[point.family].label.toLowerCase() : 'unknown family'

type Region =
  | { shape: 'circle'; center: Spot; radius: number; points: PlacedPoint[] }
  | { shape: 'rect'; a: Spot; b: Spot; points: PlacedPoint[] }

export function AxisLabels() {
  return (
    <>
      <span className={`${AXIS_LABEL} left-1 top-1/2 -translate-y-1/2`}>soapy</span>
      <span className={`${AXIS_LABEL} right-1 top-1/2 -translate-y-1/2`}>skin-like</span>
      <span className={`${AXIS_LABEL} left-1/2 top-1 -translate-x-1/2`}>warm</span>
      <span className={`${AXIS_LABEL} bottom-1 left-1/2 -translate-x-1/2`}>bright</span>
    </>
  )
}

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

const toBase = (t: ZoomTransform, sx: number, sy: number): Spot => {
  const [x, y] = t.invert([sx, sy])
  return { x, y }
}

function localPoint(event: PointerEvent<SVGSVGElement>): Spot {
  const box = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}

function useMapPoints(map: MapApi, marks: ReadonlyMap<string, MapMark>, width: number) {
  const size: MapSize = useMemo(() => ({ width, height: MAP_HEIGHT }), [width])
  const points = useMemo(
    () => (width > 0 ? placePoints(map, marks, size) : []),
    [map, marks, size, width],
  )
  const index = useMemo(() => buildIndex(points), [points])
  const bySlug = useMemo(() => new Map(points.map((p, i) => [p.slug, i])), [points])
  return { size, points, index, bySlug }
}

type MapPoints = ReturnType<typeof useMapPoints>

/** A dot pinned by a click, or reached by the keyboard (which also announces it). */
interface Pin {
  slug: string
  by: 'click' | 'key'
}

/**
 * What the map is showing besides the dots: the hovered dot, the pinned one
 * and the gathered region. Pins are slugs, not indexes: a wardrobe load
 * reorders `points` (marked dots paint last). Pointer input arrives in screen
 * pixels and is turned into base space with the zoom.
 */
function useMapSelection({ points, index, bySlug, size }: MapPoints, zoom: MapZoom) {
  const [hovered, setHovered] = useState<string | null>(null)
  const [pin, setPin] = useState<Pin | null>(null)
  const [region, setRegion] = useState<Region | null>(null)
  const closeRegion = useCallback(() => setRegion(null), [])
  const t = zoom.transform

  const pointBySlug = (slug: string | null | undefined) =>
    slug ? points[bySlug.get(slug) ?? -1] : undefined
  const pinned = pointBySlug(pin?.slug)

  const hitAt = (screen: Spot) => {
    const base = toBase(t, screen.x, screen.y)
    return { base, hit: pointAt(index, base.x, base.y, HIT_RADIUS / t.k) }
  }

  /** eased: a click on a name glides to the dot; an arrow key lands at once. */
  const activate = (slug: string, eased: boolean) => {
    const p = pointBySlug(slug)
    if (!p) return
    setPin({ slug, by: 'key' })
    zoom.reveal(p, eased)
  }

  return {
    hovered: pointBySlug(hovered),
    pinned,
    announced: pin?.by === 'key' ? pinned : undefined,
    region,
    activate,
    hover: (screen: Spot) => setHovered(hitAt(screen).hit?.slug ?? null),
    unhover: () => setHovered(null),
    clickAt: (screen: Spot) => {
      const { base, hit } = hitAt(screen)
      setPin(hit ? { slug: hit.slug, by: 'click' } : null)
      if (hit) return setRegion(null)
      const radius = REGION_RADIUS / t.k
      setRegion({ shape: 'circle', center: base, radius, points: pointsInCircle(index, base, radius) })
    },
    gather: (from: Spot, to: Spot) => {
      const a = toBase(t, from.x, from.y)
      const b = toBase(t, to.x, to.y)
      const inside = pointsInRect(index, a, b).sort((p, q) => p.name.localeCompare(q.name))
      setPin(null)
      setRegion({ shape: 'rect', a, b, points: inside })
    },
    move: (direction: Direction) => {
      const from = pin ? bySlug.get(pin.slug) : undefined
      const next =
        from === undefined ? startIndex(points, size) : nextInDirection(points, from, direction)
      const slug = next === null ? undefined : points[next]?.slug
      if (slug) activate(slug, false)
    },
    closeRegion,
    clear: () => {
      setPin(null)
      setRegion(null)
    },
  }
}

type MapSelection = ReturnType<typeof useMapSelection>

/**
 * Shift-drag draws a brush in screen pixels; letting go gathers what it covers.
 * The click that follows a brush is swallowed even if shift was released first.
 */
function useBrush(selection: MapSelection) {
  const [brush, setBrush] = useState<{ from: Spot; to: Spot } | null>(null)
  const justBrushed = useRef(false)
  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      if (!event.shiftKey || event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      justBrushed.current = true
      const at = localPoint(event)
      setBrush({ from: at, to: at })
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const at = localPoint(event)
      if (brush) return setBrush({ from: brush.from, to: at })
      if (event.buttons === 0 && event.pointerType !== 'touch') selection.hover(at)
    },
    onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
      if (!brush) return
      setBrush(null)
      const { from } = brush
      const to = localPoint(event)
      if (Math.hypot(to.x - from.x, to.y - from.y) >= BRUSH_MIN) selection.gather(from, to)
    },
    onClick: (event: MouseEvent<SVGSVGElement>) => {
      if (justBrushed.current) {
        justBrushed.current = false
        return
      }
      const box = event.currentTarget.getBoundingClientRect()
      selection.clickAt({ x: event.clientX - box.left, y: event.clientY - box.top })
    },
  }
  return { brush, handlers }
}

function useMapKeys(selection: MapSelection, zoom: MapZoom) {
  const navigate = useNavigate()
  const actions: Record<string, () => void> = {
    Enter: () => {
      const slug = selection.pinned?.slug
      if (slug) void navigate({ to: '/perfume/$slug', params: { slug } })
    },
    '+': zoom.keys.zoomIn,
    '=': zoom.keys.zoomIn,
    '-': zoom.keys.zoomOut,
    '0': zoom.keys.reset,
    Escape: selection.clear,
  }
  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    const direction = ARROWS[event.key]
    const action = direction ? () => selection.move(direction) : actions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }
}

export function MapPlot({ map, marks }: { map: MapApi; marks: ReadonlyMap<string, MapMark> }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const mapPoints = useMapPoints(map, marks, width)
  const { size, points } = mapPoints
  const svgRef = useRef<SVGSVGElement>(null)
  const zoom = useMapZoom(svgRef, size)
  const selection = useMapSelection(mapPoints, zoom)
  const { brush, handlers } = useBrush(selection)
  const onKeyDown = useMapKeys(selection, zoom)
  const t = zoom.transform
  const { pinned, region } = selection
  const cardPoint = pinned ?? selection.hovered
  const marked = points.filter((p) => p.mark)

  return (
    <>
      <div
        ref={ref}
        role="application"
        tabIndex={0}
        aria-roledescription="scent map"
        aria-label={`Scent map of ${points.length} perfumes, soapy to skin-like and bright to warm`}
        aria-describedby="map-keys"
        onKeyDown={onKeyDown}
        onPointerLeave={selection.unhover}
        className="relative overflow-hidden"
        style={{ height: MAP_HEIGHT }}
      >
        <svg
          ref={svgRef}
          width={size.width}
          height={size.height}
          aria-hidden="true"
          className={cn(
            'touch-pan-y',
            brush ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing',
          )}
          {...handlers}
        >
          <g transform={t.toString()} style={{ '--k': t.k } as CSSProperties}>
            <Grid size={size} />
            <Dots points={points} />
            {region && <RegionOutline region={region} />}
            {pinned && <FocusRing point={pinned} />}
          </g>
          {brush && <BrushRect from={brush.from} to={brush.to} />}
        </svg>
        <AxisLabels />
        {cardPoint && (
          <PointCard
            point={cardPoint}
            at={{ x: t.applyX(cardPoint.x), y: t.applyY(cardPoint.y) }}
            width={size.width}
            interactive={cardPoint === pinned}
          />
        )}
        {region && (
          <RegionPanel
            region={region}
            side={t.applyX(regionCenterX(region)) < size.width / 2 ? 'right' : 'left'}
            onClose={selection.closeRegion}
          />
        )}
        <ZoomControls zoom={zoom} />
      </div>
      <p className="sr-only" aria-live="polite">
        {selection.announced ? describe(selection.announced) : ''}
      </p>
      <MapKeys />
      {marked.length > 0 && (
        <YoursOnMap
          points={marked}
          onPick={(slug) => {
            selection.activate(slug, true)
            ref.current?.focus()
          }}
        />
      )}
    </>
  )
}

const regionCenterX = (region: Region) =>
  region.shape === 'circle' ? region.center.x : (region.a.x + region.b.x) / 2

/** The first arrow press lands on the user's first wardrobe dot, else the one nearest the middle. */
function startIndex(points: readonly PlacedPoint[], size: MapSize): number {
  const marked = points.findIndex((p) => p.mark)
  if (marked >= 0) return marked
  let best = 0
  let bestDist = Infinity
  points.forEach((p, i) => {
    const d = Math.hypot(p.x - size.width / 2, p.y - size.height / 2)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  })
  return best
}

function describe(point: PlacedPoint): string {
  const mark = point.mark ? `, ${MARK_COPY[point.mark]}` : ''
  return `${point.name} by ${point.brand}, ${familyLabel(point)}${mark}`
}

const NON_SCALING = { vectorEffect: 'non-scaling-stroke' } as const
const scaled = (px: number) => ({ r: `calc(${px}px / var(--k, 1))` }) as CSSProperties

function Grid({ size }: { size: MapSize }) {
  const quarters = [1, 2, 3].map((i) => i / 4)
  const stroke = 'rgba(243,239,231,.09)'
  return (
    <g>
      {quarters.map((q) => (
        <line key={`h${q}`} x1={0} x2={size.width} y1={q * size.height} y2={q * size.height}
          stroke={stroke} style={NON_SCALING} />
      ))}
      {quarters.map((q) => (
        <line key={`v${q}`} y1={0} y2={size.height} x1={q * size.width} x2={q * size.width}
          stroke={stroke} style={NON_SCALING} />
      ))}
    </g>
  )
}

/** Memoised on the placed points: hover, focus and pan never re-render the dots. */
const Dots = memo(function Dots({ points }: { points: PlacedPoint[] }) {
  return (
    <g>
      {points.map((point) => {
        const fill = point.family ? `var(--pig-${point.family})` : 'var(--stone-night)'
        if (!point.mark) {
          return (
            <circle key={point.slug} cx={point.x} cy={point.y} r={3.5} fill={fill}
              stroke="rgba(243,239,231,.35)" strokeWidth={0.75}
              style={{ ...scaled(3.5), ...NON_SCALING }} />
          )
        }
        return (
          <g key={point.slug}>
            <circle cx={point.x} cy={point.y} r={11} fill="none" stroke="var(--paper)"
              strokeWidth={1.25} strokeDasharray={point.mark === 'want' ? '2.5 2.5' : undefined}
              style={{ ...scaled(11), ...NON_SCALING }} />
            <circle cx={point.x} cy={point.y} r={6} fill={fill} stroke="var(--paper)"
              strokeWidth={1.5} style={{ ...scaled(6), ...NON_SCALING }} />
          </g>
        )
      })}
    </g>
  )
})

function FocusRing({ point }: { point: PlacedPoint }) {
  return (
    <circle cx={point.x} cy={point.y} r={15} fill="none" stroke="var(--paper)" strokeWidth={2}
      style={{ ...scaled(15), ...NON_SCALING }} />
  )
}

function RegionOutline({ region }: { region: Region }) {
  const common = {
    fill: 'rgba(243,239,231,.06)',
    stroke: 'rgba(243,239,231,.7)',
    strokeDasharray: '3 4',
    style: NON_SCALING,
  }
  if (region.shape === 'circle') {
    return <circle cx={region.center.x} cy={region.center.y} r={region.radius} {...common} />
  }
  const { a, b } = region
  return (
    <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)}
      height={Math.abs(b.y - a.y)} {...common} />
  )
}

function BrushRect({ from, to }: { from: Spot; to: Spot }) {
  return (
    <rect x={Math.min(from.x, to.x)} y={Math.min(from.y, to.y)} width={Math.abs(to.x - from.x)}
      height={Math.abs(to.y - from.y)} fill="rgba(243,239,231,.08)" stroke="var(--paper)"
      strokeDasharray="3 4" />
  )
}

const CARD_WIDTH = 230

function PointCard({
  point,
  at,
  width,
  interactive,
}: {
  point: PlacedPoint
  at: Spot
  width: number
  interactive: boolean
}) {
  const left = Math.min(Math.max(at.x - CARD_WIDTH / 2, 0), Math.max(width - CARD_WIDTH, 0))
  const below = at.y < 120
  return (
    <div
      // No transition: the card follows arrow keys and pans frame by frame, so easing it lags.
      className={`absolute z-10 bg-paper px-3 py-2 text-ink ${interactive ? '' : 'pointer-events-none'}`}
      style={{
        left,
        width: CARD_WIDTH,
        top: below ? at.y + 20 : undefined,
        bottom: below ? undefined : MAP_HEIGHT - at.y + 20,
      }}
    >
      <p className="font-display text-base leading-tight">{point.name}</p>
      <p className="mt-0.5 text-micro uppercase tracking-[0.2em] text-stone">
        {point.brand} · {familyLabel(point)}
        {point.mark && ` · ${MARK_COPY[point.mark]}`}
      </p>
      {interactive && (
        <p className="mt-2 flex flex-wrap gap-x-4 text-caption uppercase tracking-[0.26em]">
          <Link to="/perfume/$slug" params={{ slug: point.slug }} className="underline underline-offset-4">
            open {point.name} →
          </Link>
          <Link
            to="/compare"
            search={{ a: point.slug }}
            className="underline underline-offset-4"
            aria-label={`compare ${point.name} with another perfume`}
          >
            compare →
          </Link>
        </p>
      )}
    </div>
  )
}

const RegionPanel = memo(function RegionPanel({
  region,
  side,
  onClose,
}: {
  region: Region
  side: 'left' | 'right'
  onClose: () => void
}) {
  const count = region.points.length
  return (
    <section
      aria-label="Perfumes in the chosen region"
      className={`absolute top-3 z-20 flex ${side === 'left' ? 'left-3' : 'right-3'} max-h-[calc(100%-24px)] w-64 flex-col bg-paper text-ink`}
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-ink/15 px-3 py-2">
        <p className="text-micro uppercase tracking-[0.22em]">
          {count === 0 ? 'nothing here yet' : count === 1 ? '1 perfume here' : `${count} perfumes here`}
        </p>
        <QuietLink onClick={onClose}>close</QuietLink>
      </div>
      {count === 0 ? (
        <p className="px-3 py-3 font-display text-sm italic text-stone">
          it's where you haven't smelled yet.
        </p>
      ) : (
        <ul className="overflow-y-auto px-3 py-1">
          {region.points.map((p) => (
            <li key={p.slug} className="border-b border-ink/10 last:border-0">
              <Link
                to="/perfume/$slug"
                params={{ slug: p.slug }}
                className="flex items-center gap-2 py-1.5 text-sm hover:underline"
              >
                <i
                  aria-hidden="true"
                  className="inline-block size-[9px] shrink-0 rounded-full ring-1 ring-ink"
                  style={{ background: p.family ? `var(--pig-${p.family})` : 'transparent' }}
                />
                <span className="truncate">{p.name}</span>
                <span className="ms-auto shrink-0 text-micro uppercase tracking-[0.18em] text-stone">
                  {p.brand}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
})

/** scaleBy in and back out lands near, not on, the start (1.0000000000000002). */
const atHome = (value: number, home: number) => Math.abs(value - home) < 1e-6

function ZoomControls({ zoom }: { zoom: MapZoom }) {
  const button =
    'flex size-8 items-center justify-center border border-paper/40 bg-night text-paper ' +
    'hover:border-paper disabled:opacity-40'
  return (
    <div className="absolute bottom-3 right-3 z-10 flex gap-1">
      <button type="button" className={button} aria-label="Zoom in" onClick={zoom.zoomIn}
        disabled={zoom.transform.k >= MAX_ZOOM}>
        +
      </button>
      <button type="button" className={button} aria-label="Zoom out" onClick={zoom.zoomOut}
        disabled={atHome(zoom.transform.k, 1)}>
        −
      </button>
      <button type="button" className={`${button} w-auto px-2 text-micro uppercase tracking-[0.2em]`}
        onClick={zoom.reset}
        disabled={atHome(zoom.transform.k, 1) && atHome(zoom.transform.x, 0) && atHome(zoom.transform.y, 0)}>
        reset
      </button>
    </div>
  )
}

function YoursOnMap({ points, onPick }: { points: PlacedPoint[]; onPick: (slug: string) => void }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-micro uppercase tracking-[0.22em] text-stone-night">
        yours on the map:
      </span>
      {points.map((p) => (
        <button
          key={p.slug}
          type="button"
          onClick={() => onPick(p.slug)}
          className="text-caption uppercase tracking-[0.22em] text-paper underline decoration-paper/40 underline-offset-4 hover:decoration-paper"
        >
          {p.name}
          <span className="sr-only">, {p.mark ? MARK_COPY[p.mark] : ''}, show on the map</span>
        </button>
      ))}
    </div>
  )
}
