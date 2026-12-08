import { FAMILIES, FAMILY_BY_ID } from '@fde/domain'
import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapApi } from '@/lib/api'
import type { ListStatus } from '@/lib/perfume-list'
import {
  placePoints,
  useScentMap,
  wardrobeMarks,
  type MapMark,
  type MapSize,
  type PlacedPoint,
} from '@/lib/scent-map'
import { useWardrobe } from '@/lib/wardrobe'

const MAP_HEIGHT = 480

const AXIS_LABEL = 'pointer-events-none absolute text-[8.5px] uppercase tracking-[0.26em] text-paper/65'

const familyLabel = (point: PlacedPoint) =>
  point.family ? FAMILY_BY_ID[point.family].label.toLowerCase() : 'unknown family'

const MARK_COPY: Record<MapMark, string> = { have: 'in your wardrobe', want: 'on your wishlist' }

export function MapScreen() {
  const scent = useScentMap()
  const wardrobe = useWardrobe()
  // `items` is a fresh [] on every render until the wardrobe loads: key the memo on content.
  const marksKey = wardrobe.items.map((item) => `${item.slug}:${item.status}`).join(',')
  const marks = useMemo(() => wardrobeMarks(wardrobe.items), [marksKey])

  return (
    <div className="night bg-night px-5 py-10 text-paper sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h1 className="font-display text-[44px] font-medium leading-[1.02]">
          your wardrobe,
          <br />
          <em className="text-stone-night">in space.</em>
        </h1>
        <p className="text-right font-display text-base italic text-paper/70">
          empty space is not empty.
          <br />
          it's where you haven't smelled yet.
        </p>
      </div>

      <div className="relative mt-6" style={{ height: MAP_HEIGHT }}>
        {scent.map ? (
          <MapPlot map={scent.map} marks={marks} />
        ) : (
          <MapState status={scent.status} error={scent.error} />
        )}
        <span className={`${AXIS_LABEL} left-1 top-1/2 -translate-y-1/2`}>soapy</span>
        <span className={`${AXIS_LABEL} right-1 top-1/2 -translate-y-1/2`}>skin-like</span>
        <span className={`${AXIS_LABEL} left-1/2 top-1 -translate-x-1/2`}>warm</span>
        <span className={`${AXIS_LABEL} bottom-1 left-1/2 -translate-x-1/2`}>bright</span>
      </div>

      <Legend />
      <p className="mt-2 text-[9px] uppercase tracking-[0.18em] text-stone-night">
        {caption(scent.map, marks)}
      </p>
    </div>
  )
}

function caption(map: MapApi | null, marks: ReadonlyMap<string, MapMark>): string {
  if (!map) return 'each dot is one perfume — the color shows its family.'
  const placed = new Set(map.points.map((p) => p.slug))
  const yours = [...marks.keys()].filter((slug) => placed.has(slug)).length
  const ringed =
    yours === 0 ? '' : yours === 1 ? ' · the ringed dot is yours' : ` · the ${yours} ringed dots are yours`
  return `${map.points.length} perfumes · the color shows each one's family${ringed}.`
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

function MapPlot({ map, marks }: { map: MapApi; marks: ReadonlyMap<string, MapMark> }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const size: MapSize = { width, height: MAP_HEIGHT }
  const points = useMemo(
    () => (width > 0 ? placePoints(map, marks, { width, height: MAP_HEIGHT }) : []),
    [map, marks, width],
  )
  const [hovered, setHovered] = useState<PlacedPoint | null>(null)

  return (
    <div ref={ref} className="absolute inset-0" onPointerLeave={() => setHovered(null)}>
      <svg
        width={size.width}
        height={size.height}
        role="img"
        aria-label={`Scent map of ${points.length} perfumes, from soapy to skin-like and bright to warm`}
        className="absolute inset-0"
      >
        <Grid size={size} />
        <g>
          {points.map((point) => (
            <Dot key={point.slug} point={point} onHover={setHovered} />
          ))}
        </g>
      </svg>
      {hovered && <PointCard point={hovered} width={size.width} />}
      <WardrobeLinks points={points} onFocus={setHovered} />
    </div>
  )
}

function Grid({ size }: { size: MapSize }) {
  const quarters = [1, 2, 3].map((i) => i / 4)
  return (
    <g aria-hidden="true">
      {quarters.map((t) => (
        <line key={`h${t}`} x1={0} x2={size.width} y1={t * size.height} y2={t * size.height} stroke="rgba(243,239,231,.09)" />
      ))}
      {quarters.map((t) => (
        <line key={`v${t}`} y1={0} y2={size.height} x1={t * size.width} x2={t * size.width} stroke="rgba(243,239,231,.09)" />
      ))}
    </g>
  )
}

function Dot({ point, onHover }: { point: PlacedPoint; onHover: (p: PlacedPoint) => void }) {
  const fill = point.family ? `var(--pig-${point.family})` : 'var(--stone-night)'
  if (!point.mark) {
    return (
      <circle
        cx={point.x}
        cy={point.y}
        r={3.5}
        fill={fill}
        stroke="rgba(243,239,231,.35)"
        strokeWidth={0.75}
        onPointerEnter={() => onHover(point)}
      />
    )
  }
  return (
    <g onPointerEnter={() => onHover(point)}>
      <circle cx={point.x} cy={point.y} r={11} fill="none" stroke="var(--paper)" strokeWidth={1.25}
        strokeDasharray={point.mark === 'want' ? '2.5 2.5' : undefined} />
      <circle cx={point.x} cy={point.y} r={6} fill={fill} stroke="var(--paper)" strokeWidth={1.5} />
    </g>
  )
}

const CARD_WIDTH = 220

function PointCard({ point, width }: { point: PlacedPoint; width: number }) {
  const left = Math.min(Math.max(point.x - CARD_WIDTH / 2, 0), Math.max(width - CARD_WIDTH, 0))
  const below = point.y < 110
  return (
    <div
      className="pointer-events-none absolute bg-paper px-3 py-2 text-ink"
      style={{
        left,
        width: CARD_WIDTH,
        top: below ? point.y + 18 : undefined,
        bottom: below ? undefined : MAP_HEIGHT - point.y + 18,
      }}
    >
      <p className="font-display text-base leading-tight">{point.name}</p>
      <p className="mt-0.5 text-[8.5px] uppercase tracking-[0.2em] text-stone">
        {point.brand} · {familyLabel(point)}
        {point.mark && ` · ${MARK_COPY[point.mark]}`}
      </p>
    </div>
  )
}

/**
 * Wardrobe dots as real links, laid over their SVG dots, so they can be tabbed
 * to and opened. Keyboard travel across the whole corpus comes with slice ②.
 */
function WardrobeLinks({
  points,
  onFocus,
}: {
  points: PlacedPoint[]
  onFocus: (p: PlacedPoint | null) => void
}) {
  return (
    <>
      {points
        .filter((point) => point.mark)
        .map((point) => (
          <Link
            key={point.slug}
            to="/perfume/$slug"
            params={{ slug: point.slug }}
            aria-label={`${point.name}, ${familyLabel(point)}, ${MARK_COPY[point.mark as MapMark]}`}
            onFocus={() => onFocus(point)}
            onBlur={() => onFocus(null)}
            onPointerEnter={() => onFocus(point)}
            className="absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: point.x, top: point.y }}
          />
        ))}
    </>
  )
}

function Legend() {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-4 border-t border-paper/15 pt-4">
      {FAMILIES.map((family) => (
        <span
          key={family.id}
          className="flex items-center gap-2 text-[8.5px] uppercase tracking-[0.22em] text-stone-night"
        >
          <i
            aria-hidden="true"
            className="inline-block size-[9px] rounded-full ring-1 ring-paper"
            style={{ background: `var(--pig-${family.id})` }}
          />
          {family.label}
        </span>
      ))}
      <span className="ml-auto flex items-center gap-2 text-[8.5px] uppercase tracking-[0.22em] text-stone-night">
        <i aria-hidden="true" className="inline-block size-[13px] rounded-full ring-1 ring-paper" />
        yours
        <i aria-hidden="true" className="ml-2 inline-block size-[13px] rounded-full border border-dashed border-paper" />
        wishlist
      </span>
    </div>
  )
}

const STATE_COPY: Record<Exclude<ListStatus, 'ready'>, string> = {
  'checking-session': 'placing perfumes…',
  loading: 'placing perfumes…',
  'signed-out': 'sign in to see perfumes on the map.',
  error: 'the map could not load perfumes',
  empty: 'no perfumes to place yet.',
}

function MapState({ status, error }: { status: ListStatus; error: Error | null }) {
  const message = status === 'ready' ? STATE_COPY.empty : STATE_COPY[status]
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center"
      role={status === 'error' ? 'alert' : 'status'}
    >
      <p className="font-display text-lg italic text-paper/80">{message}</p>
      {status === 'error' && <p className="text-xs italic text-paper/60">{String(error)}</p>}
    </div>
  )
}
