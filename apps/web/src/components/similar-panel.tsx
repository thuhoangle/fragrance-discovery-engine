import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { isEmptyFilter, type FilterUpdate, type PerfumeFilter } from '@fde/domain'
import type { SimilarRow } from '@/data'
import { MatchWhy } from '@/components/match-why'
import { QuietLink } from '@/components/quiet-link'
import { SimilarFilters } from '@/components/similar-filters'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { matchSummary } from '@/lib/similar-filter'
import { cn } from '@/lib/utils'

interface SimilarPanelProps {
  rows: SimilarRow[]
  baseSlug: string
  baseName: string
  filter: PerfumeFilter
  onFilterChange: (update: FilterUpdate) => void
  /** perfumes that passed the filter, or null before the first answer */
  candidates: number | null
  /** a newer list (e.g. for a changed filter) is on its way */
  refreshing: boolean
}

export function SimilarPanel({
  rows,
  baseSlug,
  baseName,
  filter,
  onFilterChange,
  candidates,
  refreshing,
}: SimilarPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const [showNumbers, setShowNumbers] = useState(false)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const visible = expanded ? rows : rows.slice(0, 4)
  const selected = rows.find((r) => r.slug === selectedSlug) ?? rows[0]
  const waiting = candidates === null && rows.length === 0
  // While a new filter's answer is on its way, the old count would describe the wrong filter.
  const summary = refreshing
    ? 'updating…'
    : candidates === null
      ? null
      : matchSummary(!isEmptyFilter(filter), candidates, rows.length)

  return (
    <div className="flex flex-col border-t border-border pt-6 lg:border-s lg:border-t-0 lg:ps-8 lg:pt-0">
      <div
        className={cn(
          'mb-3 flex items-baseline justify-between gap-4',
          'text-caption uppercase tracking-[0.28em] text-muted-foreground',
        )}
      >
        <span>Similar — closest first</span>
        <span className="shrink-0 whitespace-nowrap">
          {rows.length} {rows.length === 1 ? 'match' : 'matches'}
        </span>
      </div>
      <SimilarFilters filter={filter} onChange={onFilterChange} />
      {summary && (
        <p aria-live="polite" className="mb-2 text-caption italic text-muted-foreground">
          {summary}
        </p>
      )}
      <div aria-busy={refreshing || waiting} className={cn('transition-opacity duration-150', refreshing && 'opacity-60')}>
        {waiting && Array.from({ length: 4 }, (_, i) => <PendingRow key={i} />)}
        {visible.map((row) => {
          const isSelected = row.slug === selected?.slug
          return (
            <div key={row.slug} className="border-b border-border py-3">
              <div className="flex items-center gap-3">
                <i
                  aria-hidden="true"
                  className={`size-[11px] shrink-0 rounded-full ring-1 ring-ink/30 ${
                    row.family ? FAMILY_PIGMENT_BG[row.family] : 'bg-transparent'
                  }`}
                />
                <Link
                  to="/perfume/$slug"
                  params={{ slug: row.slug }}
                  className="flex-1 font-display text-lg leading-tight underline decoration-transparent underline-offset-4 transition-colors hover:decoration-ink"
                >
                  {row.name}
                </Link>
                <span className="text-caption text-muted-foreground">
                  {showNumbers ? `${row.score}/100` : row.closeness}
                </span>
              </div>
              <div className="ms-6 mt-2 h-[3px] bg-border">
                <div className="h-full bg-ink" style={{ width: `${row.score}%` }} />
              </div>
              <div className="ms-6 mt-1 flex items-baseline justify-between gap-3">
                <p className="text-micro uppercase tracking-[0.18em] text-muted-foreground">
                  {row.brand}
                </p>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`why ${row.name} matches`}
                  onClick={() => setSelectedSlug(row.slug)}
                  className={cn(
                    'text-micro uppercase tracking-[0.18em] underline-offset-4 hover:underline',
                    isSelected ? 'font-medium text-ink' : 'text-muted-foreground',
                  )}
                >
                  {isSelected ? 'why ↓' : 'why'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-auto border-t border-ink pt-4">
        {selected ? (
          <MatchWhy row={selected} baseName={baseName} />
        ) : (
          !waiting && (
            <p className="text-xs italic text-muted-foreground">no neighbours to compare yet.</p>
          )
        )}
        <div className="mt-4 flex flex-wrap gap-5">
          <QuietLink onClick={() => setExpanded((v) => !v)} expanded={expanded}>
            {expanded ? 'see top 4' : `see all ${rows.length}`} →
          </QuietLink>
          <QuietLink onClick={() => setShowNumbers((v) => !v)} pressed={showNumbers}>
            {showNumbers ? 'hide numbers' : 'show numbers'} →
          </QuietLink>
          <Link
            to="/discover"
            search={{ like: baseSlug }}
            className="text-caption uppercase tracking-[0.26em] underline decoration-ink/40 underline-offset-4 hover:decoration-ink"
          >
            like this, but… →
          </Link>
        </div>
      </div>
    </div>
  )
}

/** A neighbour row's exact box while the list loads: hairline bar, no text. */
function PendingRow() {
  return (
    <div aria-hidden="true" className="border-b border-border py-3">
      <div className="flex items-center gap-3">
        <i className="size-[11px] shrink-0 rounded-full ring-1 ring-ink/15" />
        <span className="flex-1 font-display text-lg leading-tight">{'\u00a0'}</span>
      </div>
      <div className="ms-6 mt-2 h-[3px] bg-border" />
      <p className="ms-6 mt-1 text-micro uppercase tracking-[0.18em]">{'\u00a0'}</p>
    </div>
  )
}
