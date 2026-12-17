import { FAMILIES } from '@fde/domain'
import { useMemo } from 'react'
import { ErrorDetail } from '@/components/error-detail'
import { AxisLabels, MAP_HEIGHT, MapKeys, MapPlot } from '@/components/map-plot'
import type { MapApi } from '@/lib/api'
import type { ListStatus } from '@/lib/perfume-list'
import { useScentMap, wardrobeMarks, type MapMark } from '@/lib/scent-map'
import { useWardrobe } from '@/lib/wardrobe'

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
        <p className="text-end font-display text-base italic text-paper/70">
          empty space is not empty.
          <br />
          it's where you haven't smelled yet.
        </p>
      </div>

      <div className="mt-6">
        {scent.map ? (
          <MapPlot map={scent.map} marks={marks} />
        ) : (
          <>
            <div className="relative" style={{ height: MAP_HEIGHT }}>
              <MapState status={scent.status} error={scent.error} />
              <AxisLabels />
            </div>
            <MapKeys />
          </>
        )}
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
      <span className="ms-auto flex items-center gap-2 text-[8.5px] uppercase tracking-[0.22em] text-stone-night">
        <i aria-hidden="true" className="inline-block size-[13px] rounded-full ring-1 ring-paper" />
        yours
        <i aria-hidden="true" className="ms-2 inline-block size-[13px] rounded-full border border-dashed border-paper" />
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
      {status === 'error' && <ErrorDetail error={error} className="mt-0 text-paper/60" />}
    </div>
  )
}
