import { FAMILIES, FAMILY_BY_ID } from '@fde/domain'
import { useState } from 'react'
import { MAP_PLACEMENTS, MAP_SLUGS, placeDots, type MapDot } from '@/lib/map-dots'
import { usePerfumeList, type ListStatus } from '@/lib/perfume-list'

const GRID_Y = [80, 160, 240, 320]
const GRID_X = [220, 440, 660, 880]

const AXIS_LABEL =
  'absolute text-[8.5px] uppercase tracking-[0.26em] text-paper/65'

const familyLabel = (dot: MapDot) => (dot.family ? FAMILY_BY_ID[dot.family].label : 'unknown')

export function MapScreen() {
  const list = usePerfumeList(MAP_SLUGS)
  const dots = placeDots(MAP_PLACEMENTS, list.perfumes)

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

      <div className="relative mt-6 h-[400px]">
        <svg
          viewBox="0 0 1100 400"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          {GRID_Y.map((y) => (
            <line key={y} x1="0" y1={y} x2="1100" y2={y} stroke="rgba(243,239,231,.09)" />
          ))}
          {GRID_X.map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="400" stroke="rgba(243,239,231,.09)" />
          ))}
          <line x1="0" y1="200" x2="1100" y2="200" stroke="rgba(243,239,231,.24)" />
          <line x1="550" y1="0" x2="550" y2="400" stroke="rgba(243,239,231,.24)" />
        </svg>

        <span className={`${AXIS_LABEL} left-1 top-1/2 -translate-y-1/2`}>soapy</span>
        <span className={`${AXIS_LABEL} right-1 top-1/2 -translate-y-1/2`}>skin-like</span>
        <span className={`${AXIS_LABEL} left-1/2 top-1 -translate-x-1/2`}>warm</span>
        <span className={`${AXIS_LABEL} bottom-1 left-1/2 -translate-x-1/2`}>bright</span>

        {dots.length > 0 ? (
          <Dots dots={dots} />
        ) : (
          <MapState status={list.status} error={list.error} />
        )}
      </div>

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
        <span className="ml-auto text-[8.5px] uppercase tracking-[0.22em] text-stone-night">
          open full map →
        </span>
      </div>
      <p className="mt-2 text-[9px] uppercase tracking-[0.18em] text-stone-night">
        each dot is one of your perfumes — the color shows its family.
      </p>
    </div>
  )
}

function Dots({ dots }: { dots: MapDot[] }) {
  const [selected, setSelected] = useState(dots[0]?.slug)
  const dot = dots.find((item) => item.slug === selected) ?? dots[0]

  return (
    <>
      {dots.map((item) => (
        <button
          key={item.slug}
          type="button"
          aria-label={`${item.name}, ${familyLabel(item)} family`}
          onFocus={() => setSelected(item.slug)}
          onMouseEnter={() => setSelected(item.slug)}
          onClick={() => setSelected(item.slug)}
          className="absolute size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-paper"
          style={{
            left: `${item.x}%`,
            top: `${item.y}%`,
            background: item.family ? `var(--pig-${item.family})` : 'transparent',
          }}
        />
      ))}
      {dot && (
        <span
          className="pointer-events-none absolute whitespace-nowrap bg-paper px-2 py-1 text-[8.5px] tracking-[0.2em] text-ink"
          style={{ left: `${dot.x}%`, top: `${dot.y}%`, transform: 'translate(-50%, -245%)' }}
        >
          {dot.name.toUpperCase()}
          <span className="text-stone"> · {familyLabel(dot).toLowerCase()}</span>
        </span>
      )}
    </>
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
  // 'ready' with zero dots: every returned perfume lacked a placement.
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
