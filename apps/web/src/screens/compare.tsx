import {
  axisDeltas,
  compareAccords,
  compareNotes,
  FAMILY_BY_ID,
  type AxisDelta,
  type WeightedAccord,
} from '@fde/domain'
import { Link, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { pigmentOf, usePerfume, type PerfumeApi } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { AXIS_WORDS, deltaWords, foldForSearch, pickMatches } from '@/lib/compare'
import { useScentMap } from '@/lib/scent-map'

const LABEL = 'text-[9px] uppercase tracking-[0.24em] text-muted-foreground'

export function CompareScreen({ a, b }: { a: string | undefined; b: string | undefined }) {
  const { session, loading } = useSession()
  return (
    <div className="py-8">
      <p className={LABEL}>side by side</p>
      {loading ? (
        <h1 className="mt-3 font-display text-5xl font-medium leading-none">opening…</h1>
      ) : !session ? (
        <h1 className="mt-3 font-display text-4xl font-medium leading-none">
          sign in to compare perfumes.
        </h1>
      ) : a && b && a !== b ? (
        <Comparison a={a} b={b} userId={session.user.id} />
      ) : (
        <ChooseSide chosen={a ?? b} side={a ? 'b' : 'a'} userId={session.user.id} />
      )}
    </div>
  )
}

function Comparison({ a, b, userId }: { a: string; b: string; userId: string }) {
  const pa = usePerfume(a, userId)
  const pb = usePerfume(b, userId)
  if (pa.data && pb.data) return <CompareBody a={pa.data} b={pb.data} />
  const error = pa.error ?? pb.error
  return (
    <div className="mt-3">
      <h1 className="font-display text-5xl font-medium leading-none">
        {error ? 'comparison unavailable' : 'opening…'}
      </h1>
      {error && <p className="mt-3 text-xs italic text-muted-foreground">{String(error)}</p>}
    </div>
  )
}

function CompareBody({ a, b }: { a: PerfumeApi; b: PerfumeApi }) {
  const deltas = axisDeltas(a.accords, b.accords)
  return (
    <>
      <h1 className="sr-only">
        {a.name} and {b.name}, side by side
      </h1>
      <div className="mt-4 grid grid-cols-2 gap-6 border-b border-border pb-6">
        <Heading perfume={a} side="a" other={b.slug} />
        <Heading perfume={b} side="b" other={a.slug} />
      </div>
      <section aria-labelledby="where" className="mt-8">
        <h2 id="where" className={LABEL}>where they sit</h2>
        {deltas ? (
          <div className="mt-4 grid gap-6">
            {deltas.map((d) => (
              <AxisBar key={d.axis} delta={d} nameA={a.name} nameB={b.name} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm italic text-muted-foreground">
            one of them has too few accords to place on the map.
          </p>
        )}
      </section>
      <AccordMirror a={a} b={b} />
      <NoteSplitView a={a} b={b} />
    </>
  )
}

function Heading({ perfume, side, other }: { perfume: PerfumeApi; side: 'a' | 'b'; other: string }) {
  const family = pigmentOf(perfume.family)
  return (
    <div className={side === 'b' ? 'text-right' : ''}>
      <p className={`flex items-center gap-2 ${LABEL} ${side === 'b' ? 'justify-end' : ''}`}>
        <SideMark side={side} />
        {family ? FAMILY_BY_ID[family].label : 'unknown family'}
      </p>
      <Link
        to="/perfume/$slug"
        params={{ slug: perfume.slug }}
        className="mt-2 block font-display text-3xl font-medium leading-tight hover:underline sm:text-4xl"
      >
        {perfume.name}
      </Link>
      <p className="mt-1 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">{perfume.brand}</p>
      <Link
        to="/compare"
        search={side === 'a' ? { b: other } : { a: other }}
        className="mt-2 inline-block text-[10px] uppercase tracking-[0.26em] underline decoration-ink/40 underline-offset-4"
      >
        change
      </Link>
    </div>
  )
}

/** A is a ring, B a filled dot: the two sides never rely on colour. */
function SideMark({ side }: { side: 'a' | 'b' }) {
  return (
    <i
      aria-hidden="true"
      className={`inline-block size-[10px] rounded-full border border-ink ${side === 'b' ? 'bg-ink' : ''}`}
    />
  )
}

const pct = (value: number) => `${((value + 1) / 2) * 100}%`

/**
 * One axis: the track runs −1 … +1 with both perfumes marked on it, and the
 * bar between them diverges from A toward B, so its length is the gap and its
 * direction says which end B leans to.
 */
function AxisBar({ delta, nameA, nameB }: { delta: AxisDelta; nameA: string; nameB: string }) {
  const words = AXIS_WORDS[delta.axis]
  const from = Math.min(delta.a, delta.b)
  const to = Math.max(delta.a, delta.b)
  const sign = delta.delta >= 0 ? '+' : '−'
  return (
    <figure className="grid grid-cols-[64px_1fr_64px] items-center gap-3">
      <span className={LABEL}>{words.low}</span>
      <div
        className="relative h-6"
        role="img"
        aria-label={`${words.low} to ${words.high}: ${nameA} at ${delta.a.toFixed(2)}, ${nameB} at ${delta.b.toFixed(2)}`}
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-ink/25" />
        <div className="absolute top-0 h-full w-px bg-ink/40" style={{ left: '50%' }} />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 bg-ink/70"
          style={{ left: pct(from), width: `${((to - from) / 2) * 100}%` }}
        />
        <Marker at={delta.a} side="a" />
        <Marker at={delta.b} side="b" />
      </div>
      <span className={`${LABEL} text-right`}>{words.high}</span>
      <figcaption className="col-span-3 text-center font-display text-sm italic">
        {deltaWords(delta, nameB)}
        <span className="ml-2 not-italic text-[9px] tracking-[0.2em] text-muted-foreground">
          {sign}
          {Math.abs(delta.delta).toFixed(2)}
        </span>
      </figcaption>
    </figure>
  )
}

function Marker({ at, side }: { at: number; side: 'a' | 'b' }) {
  return (
    <i
      aria-hidden="true"
      className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink ${side === 'b' ? 'bg-ink' : 'bg-background'}`}
      style={{ left: pct(at) }}
    />
  )
}

interface MirrorRow {
  name: string
  a: number | null
  b: number | null
  kind: 'shared' | 'a' | 'b'
}

function mirrorRows(a: readonly WeightedAccord[], b: readonly WeightedAccord[]): MirrorRow[] {
  const split = compareAccords(a, b)
  return [
    ...split.shared.map((s) => ({ name: s.name, a: s.a ?? 0, b: s.b ?? 0, kind: 'shared' as const })),
    ...split.onlyA.map((s) => ({ name: s.name, a: s.strength ?? 0, b: null, kind: 'a' as const })),
    ...split.onlyB.map((s) => ({ name: s.name, a: null, b: s.strength ?? 0, kind: 'b' as const })),
  ]
}

/** Accords as a mirrored bar chart: A grows left, B grows right; shared rows have both. */
function AccordMirror({ a, b }: { a: PerfumeApi; b: PerfumeApi }) {
  const rows = mirrorRows(a.accords, b.accords)
  const shared = rows.filter((r) => r.kind === 'shared').length
  return (
    <section aria-labelledby="accords" className="mt-10">
      <h2 id="accords" className={LABEL}>
        accords · {shared} shared, {rows.length - shared} on one side
      </h2>
      <ul className="mt-4 grid gap-1.5">
        {rows.map((row) => (
          <li key={row.name} className="grid grid-cols-[1fr_120px_1fr] items-center gap-3">
            <StrengthBar value={row.a} align="right" />
            <span className={`text-center text-xs ${row.kind === 'shared' ? 'font-semibold' : 'text-muted-foreground'}`}>
              {row.name}
              <span className="sr-only">: {mirrorLabel(row, a.name, b.name)}</span>
              {row.kind === 'shared' && (
                <span aria-hidden="true" className="ml-1 text-[8px] uppercase tracking-[0.2em]">both</span>
              )}
            </span>
            <StrengthBar value={row.b} align="left" />
          </li>
        ))}
      </ul>
    </section>
  )
}

function mirrorLabel(row: MirrorRow, nameA: string, nameB: string): string {
  if (row.kind === 'a') return `only in ${nameA}`
  if (row.kind === 'b') return `only in ${nameB}`
  return `in both`
}

function StrengthBar({ value, align }: { value: number | null; align: 'left' | 'right' }) {
  return (
    <div className={`flex h-2.5 ${align === 'right' ? 'justify-end' : 'justify-start'}`}>
      {value !== null && (
        <div className="h-full bg-ink/75" style={{ width: `${Math.max(value, 0.04) * 100}%` }} />
      )}
    </div>
  )
}

function allNotes(perfume: PerfumeApi): string[] {
  const { top, middle, base, unspecified } = perfume.notes
  return [...top, ...middle, ...base, ...unspecified]
}

function NoteSplitView({ a, b }: { a: PerfumeApi; b: PerfumeApi }) {
  const split = compareNotes(allNotes(a), allNotes(b))
  const shared = split.shared.map((n) => (n.name === n.nameInB ? n.name : `${n.name} / ${n.nameInB}`))
  const columns = [
    { side: 'a', title: `only ${a.name}`, notes: split.onlyA },
    { side: 'both', title: 'in both', notes: shared },
    { side: 'b', title: `only ${b.name}`, notes: split.onlyB },
  ]
  return (
    <section aria-labelledby="notes" className="mt-10">
      <h2 id="notes" className={LABEL}>notes</h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-3">
        {columns.map((col) => (
          <div key={col.side}>
            <h3 className="font-display text-base italic">{col.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {col.notes.length > 0 ? col.notes.join(' · ') : 'none'}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

/** Pick the missing side from the corpus by name or brand. */
function ChooseSide({
  chosen,
  side,
  userId,
}: {
  chosen: string | undefined
  side: 'a' | 'b'
  userId: string
}) {
  const scent = useScentMap()
  const chosenPerfume = usePerfume(chosen ?? '', userId).data
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const candidates = useMemo(
    () =>
      (scent.map?.points ?? [])
        .filter((p) => p.slug !== chosen)
        .map((p) => ({ point: p, key: foldForSearch(`${p.name} ${p.brand}`) })),
    [scent.map, chosen],
  )
  const results = pickMatches(candidates, query)
  const pick = (slug: string) =>
    void navigate({ to: '/compare', search: side === 'b' ? { a: chosen, b: slug } : { a: slug, b: chosen } })

  return (
    <div className="mt-3 max-w-xl">
      <h1 className="font-display text-4xl font-medium leading-tight">
        {chosenPerfume ? <>compare {chosenPerfume.name} with…</> : 'pick two perfumes.'}
      </h1>
      <label className={`mt-6 block ${LABEL}`} htmlFor="compare-search">
        find a perfume by name or house
      </label>
      <input
        id="compare-search"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mt-2 w-full border-b border-ink bg-transparent py-2 font-display text-xl outline-none"
      />
      {scent.status === 'error' && (
        <p role="alert" className="mt-3 text-xs italic text-muted-foreground">
          the perfume list could not load: {String(scent.error)}
        </p>
      )}
      <ul className="mt-3">
        {results.map(({ point: p }) => (
          <li key={p.slug} className="border-b border-border">
            <button type="button" onClick={() => pick(p.slug)} className="flex w-full items-baseline gap-3 py-2 text-left hover:underline">
              <span className="font-display text-lg">{p.name}</span>
              <span className="ml-auto text-[9px] uppercase tracking-[0.22em] text-muted-foreground">{p.brand}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
