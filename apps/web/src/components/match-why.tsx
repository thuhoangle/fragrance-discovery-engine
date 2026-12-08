import type { ReactNode } from 'react'
import type { SimilarRow } from '@/data'
import {
  accordChips,
  dataNoteLines,
  diffChips,
  dimBars,
  noteShareChips,
  sharedSummary,
  type DimBar,
} from '@/lib/explain-view'

const LABEL = 'text-[9px] uppercase tracking-[0.26em] text-muted-foreground'
const CHIP = 'border border-border px-2 py-1 text-[8.5px] uppercase tracking-[0.16em]'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-3 first:mt-0">
      <h3 className={LABEL}>{title}</h3>
      <div className="mt-1.5">{children}</div>
    </section>
  )
}

/** Zero sits in the middle; the fill grows toward whichever end the neighbour leans. */
function DivergingBar({ bar }: { bar: DimBar }) {
  const half = Math.abs(bar.percent) / 2
  return (
    <div className="mt-2">
      <p className="text-[10px] text-ink">{bar.text}</p>
      <div className="mt-1 flex items-center gap-2 text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">
        <span className="w-12 text-right">{bar.low}</span>
        <div
          role="img"
          aria-label={`${bar.low} to ${bar.high}: ${bar.text}`}
          className="relative h-[5px] flex-1 bg-border"
        >
          <span aria-hidden="true" className="absolute inset-y-[-3px] left-1/2 w-px bg-ink/50" />
          <span
            aria-hidden="true"
            className="absolute inset-y-0 bg-ink"
            style={bar.percent >= 0 ? { left: '50%', width: `${half}%` } : { right: '50%', width: `${half}%` }}
          />
        </div>
        <span className="w-12">{bar.high}</span>
      </div>
    </div>
  )
}

/** The structured explanation of one neighbour: shares, differences, data gaps. */
export function MatchWhy({ row, baseName }: { row: SimilarRow; baseName: string }) {
  const e = row.explanation
  const notesShared = noteShareChips(e)
  const accordsShared = accordChips(e)
  const summary = sharedSummary(e)
  const bars = dimBars(e)
  const diffs = diffChips(e)
  const notes = dataNoteLines(e, { base: baseName, candidate: row.name })

  return (
    <div aria-live="polite">
      <p className={LABEL}>
        Why they match — <span className="text-ink">{row.name}</span>
      </p>
      <div className="mt-3">
        <Section title="Shares">
          {notesShared.length + accordsShared.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {notesShared.map((chip) => (
                <li key={chip.key} className={CHIP}>
                  {chip.label} <span className="text-muted-foreground">{chip.percent}%</span>
                </li>
              ))}
              {accordsShared.map((label) => (
                <li key={label} className={`${CHIP} text-muted-foreground`}>
                  {label}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs italic text-muted-foreground">no notes or accords in common.</p>
          )}
          {summary && <p className="mt-1.5 text-[10px] italic text-muted-foreground">{summary}</p>}
        </Section>
        <Section title="Differs">
          {bars.length === 0 && diffs.length === 0 && (
            <p className="text-xs italic text-muted-foreground">no clear differences.</p>
          )}
          {bars.map((bar) => (
            <DivergingBar key={bar.key} bar={bar} />
          ))}
          {diffs.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {diffs.map((chip) => (
                <li key={chip.key} title={chip.title} className={CHIP}>
                  <span aria-hidden="true">{chip.text}</span>
                  <span className="sr-only">{chip.title}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        {notes.length > 0 && (
          <Section title="Data note">
            <ul className="text-[10px] italic text-muted-foreground">
              {notes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
  )
}
