import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { SimilarRow } from '@/data'
import { QuietLink } from '@/components/quiet-link'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'

interface SimilarPanelProps {
  rows: SimilarRow[]
  why: string[]
}

export function SimilarPanel({ rows, why }: SimilarPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const [showNumbers, setShowNumbers] = useState(false)
  const visible = expanded ? rows : rows.slice(0, 4)

  return (
    <div className="flex flex-col border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <div className="mb-3 flex items-baseline justify-between text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
        <span>Similar — closest first</span>
        <span>{rows.length} matches</span>
      </div>
      {visible.map((row) => (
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
          <p className="ml-6 mt-1 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
            {row.brand}
          </p>
        </div>
      ))}
      <div className="mt-auto border-t border-ink pt-4">
        <p className="text-[9px] uppercase tracking-[0.26em] text-muted-foreground">
          Why they match
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {why.map((item) => (
            <span
              key={item}
              className="border border-border px-2 py-1 text-[8.5px] uppercase tracking-[0.16em]"
            >
              {item}
            </span>
          ))}
        </div>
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
