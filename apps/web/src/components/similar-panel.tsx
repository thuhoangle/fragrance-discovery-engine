import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { SimilarRow } from '@/data'
import { MatchWhy } from '@/components/match-why'
import { QuietLink } from '@/components/quiet-link'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { cn } from '@/lib/utils'

interface SimilarPanelProps {
  rows: SimilarRow[]
  baseName: string
}

export function SimilarPanel({ rows, baseName }: SimilarPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const [showNumbers, setShowNumbers] = useState(false)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const visible = expanded ? rows : rows.slice(0, 4)
  const selected = rows.find((r) => r.slug === selectedSlug) ?? rows[0]

  return (
    <div className="flex flex-col border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <div className="mb-3 flex items-baseline justify-between text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
        <span>Similar — closest first</span>
        <span>{rows.length} matches</span>
      </div>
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
                className="flex-1 font-display text-lg leading-tight hover:text-stone"
              >
                {row.name}
              </Link>
              <span className="text-[10px] text-muted-foreground">
                {showNumbers ? `${row.score}/100` : row.closeness}
              </span>
            </div>
            <div className="ml-6 mt-2 h-[3px] bg-border">
              <div className="h-full bg-ink" style={{ width: `${row.score}%` }} />
            </div>
            <div className="ml-6 mt-1 flex items-baseline justify-between gap-3">
              <p className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                {row.brand}
              </p>
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={`why ${row.name} matches`}
                onClick={() => setSelectedSlug(row.slug)}
                className={cn(
                  'text-[9px] uppercase tracking-[0.18em] underline-offset-4 hover:underline',
                  isSelected ? 'font-medium text-ink' : 'text-muted-foreground',
                )}
              >
                {isSelected ? 'why ↓' : 'why'}
              </button>
            </div>
          </div>
        )
      })}
      <div className="mt-auto border-t border-ink pt-4">
        {selected ? (
          <MatchWhy row={selected} baseName={baseName} />
        ) : (
          <p className="text-xs italic text-muted-foreground">no neighbours to compare yet.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-5">
          <QuietLink onClick={() => setExpanded((v) => !v)} expanded={expanded}>
            {expanded ? 'see top 4' : `see all ${rows.length}`} →
          </QuietLink>
          <QuietLink onClick={() => setShowNumbers((v) => !v)} pressed={showNumbers}>
            {showNumbers ? 'hide numbers' : 'show numbers'} →
          </QuietLink>
        </div>
      </div>
    </div>
  )
}
