import { FILTER_KEYS, MAX_QUERY_TEXT, type AdjustDir } from '@fde/domain'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ErrorDetail } from '@/components/error-detail'
import { QuietLink } from '@/components/quiet-link'
import { SignInCard } from '@/components/sign-in-card'
import { useSession } from '@/lib/auth'
import {
  fetchTextParse,
  fromParsedQuery,
  suggestAdjusts,
  textParseKey,
  toDiscoverSearch,
  toggleAdjust,
  useDiscover,
  useTextParse,
  type DiscoverApi,
  type DiscoverParams,
  type DiscoverRowApi,
} from '@/lib/discover'
import { toPerfumeCards } from '@/lib/perfume-list'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { cn } from '@/lib/utils'

const CHIP =
  'border border-border px-2 py-0.5 text-[9px] uppercase tracking-[0.16em] hover:border-ink'
const EYEBROW = 'text-[10px] uppercase tracking-[0.24em] text-muted-foreground'

const LEDGER_ROW = cn(
  'grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-x-3 py-1.5',
  'border-b border-border/60 last:border-b-0',
  'sm:grid-cols-[1.5rem_minmax(0,14rem)_minmax(0,1fr)_auto]',
)
const LEDGER_DETAIL = cn(
  'col-start-2 row-start-2 min-w-0',
  'text-[10px] uppercase tracking-[0.14em] text-muted-foreground',
  'sm:col-start-auto sm:row-start-auto',
)

type OptionalKey = 'season' | 'time' | (typeof FILTER_KEYS)[number]

function without(params: DiscoverParams, key: OptionalKey): DiscoverParams {
  const { [key]: _dropped, ...rest } = params
  return rest
}

interface DiscoverScreenProps {
  params: DiscoverParams
  onChange: (next: DiscoverParams) => void
}

export function DiscoverScreen({ params, onChange }: DiscoverScreenProps) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const result = useDiscover(params, userId)
  // Placeholder data belongs to the previous query: never show it as this one's answer.
  const data = result.isPlaceholderData ? undefined : result.data

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        discover
        <span className="flex-1 border-t border-border" />
      </p>
      {loading ? (
        <Quiet title="opening…" />
      ) : userId === null ? (
        <SignedOut />
      ) : (
        <>
          <QueryBox key={params.q ?? ''} params={params} onChange={onChange} userId={userId} />
          <Ignored q={params.q} userId={userId} />
        </>
      )}
      {userId === null || loading ? null : result.isError ? (
        <div role="alert" className="max-w-[60ch]">
          <Quiet title="search unavailable" />
          <ErrorDetail error={result.error} />
        </div>
      ) : !data ? (
        <Quiet title="searching…" />
      ) : (
        <DiscoverResult data={data} params={params} onChange={onChange} />
      )}
    </div>
  )
}

function DiscoverResult({ data, params, onChange }: DiscoverScreenProps & { data: DiscoverApi }) {
  switch (data.status) {
    case 'ok':
      return <QueryResults data={data} params={params} onChange={onChange} />
    case 'pick-anchor':
      return (
        <section aria-label="pick a perfume">
          <h1 className="font-display text-4xl font-medium">which “{data.anchor}”?</h1>
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {toPerfumeCards(data.choices).map((card) => (
              <li key={card.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <button
                  type="button"
                  onClick={() => onChange({ ...params, like: card.slug })}
                  className="min-w-0 text-start font-display text-xl leading-tight hover:underline"
                >
                  {card.name}
                </button>
                <span className={cn('sm:ms-auto sm:text-end', EYEBROW)}>{card.byline}</span>
              </li>
            ))}
          </ul>
        </section>
      )
    case 'anchor-not-found':
      return <Quiet title={`no perfume called “${data.anchor}”`} detail="try the search box." />
    case 'empty':
      return (
        <Quiet
          title="start from a perfume"
          detail="type what you want above, or open any perfume and choose “like this, but…”."
        />
      )
  }
}

type OkData = Extract<DiscoverApi, { status: 'ok' }>

function QueryResults({ data, params, onChange }: DiscoverScreenProps & { data: OkData }) {
  const toggle = (accord: string, dir: AdjustDir) => onChange(toggleAdjust(params, accord, dir))
  const suggested = suggestAdjusts(data.anchor, data.rows, params, data.vibes)
  return (
    <>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">
        {data.anchor ? `like ${data.anchor.name}` : 'your search'}
      </h1>
      {data.anchor && <p className={cn('mt-2', EYEBROW)}>{data.anchor.brand}</p>}
      <ActiveChips params={params} onChange={onChange} toggle={toggle} />
      <SuggestRow label="less" accords={suggested.less} onPick={(a) => toggle(a, 'less')} />
      <SuggestRow label="more" accords={suggested.more} onPick={(a) => toggle(a, 'more')} />
      <ContextRow params={params} onChange={onChange} />
      {data.vibes.length > 0 && (
        <p className="mt-4 text-xs italic text-muted-foreground">
          {data.vibes
            .map(({ vibe, accords }) =>
              accords.length > 0
                ? `matched vibe: ${vibe} (${accords.join(', ')})`
                : `matched vibe: ${vibe}`,
            )
            .join(' · ')}
        </p>
      )}
      {data.unsupported.length > 0 && (
        <p role="status" className="mt-4 text-xs italic text-muted-foreground">
          can’t search by {data.unsupported.join(', ')} yet; showing results without it.
        </p>
      )}
      {data.rows.length === 0 ? (
        <div className="mt-8">
          <Quiet
            title="nothing fits all of that."
            detail="remove a chip above to widen the search."
          />
        </div>
      ) : (
        <>
          <p className={cn('mt-8', EYEBROW)}>
            {data.rows.length < data.candidates
              ? `closest ${data.rows.length} of ${data.candidates}`
              : `${data.rows.length} found`}
          </p>
          <ResultList rows={data.rows} />
        </>
      )}
    </>
  )
}

function ActiveChips(props: DiscoverScreenProps & { toggle: (a: string, d: AdjustDir) => void }) {
  const { params, onChange, toggle } = props
  const adjusts = [
    ...params.more.map((accord) => ({ accord, dir: 'more' as const })),
    ...params.less.map((accord) => ({ accord, dir: 'less' as const })),
  ]
  const filters = FILTER_KEYS.flatMap((key) => {
    const value = params[key]
    return value ? [{ key, value }] : []
  })
  const empty = adjusts.length === 0 && filters.length === 0 && params.vibe.length === 0
  if (empty && !params.season && !params.time) return null
  return (
    <div role="group" aria-label="your adjustments" className="mt-6 flex flex-wrap items-center gap-2">
      {params.q && <span className={cn('me-2', EYEBROW)}>interpreted as</span>}
      {adjusts.map(({ accord, dir }) => (
        <button
          key={`${dir}-${accord}`}
          type="button"
          className={cn(CHIP, 'border-ink')}
          aria-label={`remove ${dir} ${accord}`}
          onClick={() => toggle(accord, dir)}
        >
          {dir} {accord} ×
        </button>
      ))}
      {params.vibe.map((vibe) => (
        <button
          key={`vibe-${vibe}`}
          type="button"
          className={cn(CHIP, 'border-ink')}
          aria-label={`remove vibe ${vibe}`}
          onClick={() => onChange({ ...params, vibe: params.vibe.filter((v) => v !== vibe) })}
        >
          vibe {vibe} ×
        </button>
      ))}
      {filters.map(({ key, value }) => (
        <button
          key={key}
          type="button"
          className={cn(CHIP, 'border-ink')}
          aria-label={`remove ${key} ${value}`}
          onClick={() => onChange(without(params, key))}
        >
          {key} {value} ×
        </button>
      ))}
      {params.season && (
        <button
          type="button"
          className={cn(CHIP, 'border-ink')}
          aria-label={`remove ${params.season}`}
          onClick={() => onChange(without(params, 'season'))}
        >
          {params.season} ×
        </button>
      )}
      {params.time && (
        <button
          type="button"
          className={cn(CHIP, 'border-ink')}
          aria-label={`remove ${params.time}`}
          onClick={() => onChange(without(params, 'time'))}
        >
          {params.time} ×
        </button>
      )}
    </div>
  )
}

function SuggestRow(props: { label: AdjustDir; accords: string[]; onPick: (a: string) => void }) {
  const { label, accords, onPick } = props
  if (accords.length === 0) return null
  return (
    <div role="group" aria-label={`${label} of`} className="mt-3 flex flex-wrap items-center gap-2">
      <span className={cn('w-12', EYEBROW)}>{label}</span>
      {accords.map((accord) => (
        <button key={accord} type="button" className={CHIP} onClick={() => onPick(accord)}>
          {label} {accord}
        </button>
      ))}
    </div>
  )
}

function ContextRow({ params, onChange }: DiscoverScreenProps) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-4">
      <span className={cn('w-12', EYEBROW)}>for</span>
      {(['summer', 'winter'] as const).map((season) => (
        <QuietLink
          key={season}
          pressed={params.season === season}
          onClick={() =>
            onChange(params.season === season ? without(params, 'season') : { ...params, season })
          }
        >
          {season}
        </QuietLink>
      ))}
      {(['day', 'night'] as const).map((time) => (
        <QuietLink
          key={time}
          pressed={params.time === time}
          onClick={() =>
            onChange(params.time === time ? without(params, 'time') : { ...params, time })
          }
        >
          {time}
        </QuietLink>
      ))}
    </div>
  )
}

function adjustLabel({ accord, dir, met }: DiscoverRowApi['adjusted'][number]): string {
  if (dir === 'less') return met ? `no ${accord}` : `still ${accord}`
  return met ? `has ${accord}` : `no ${accord}`
}

/** Ranked, one tight line each: rank, name, brand, top accords, adjustments, match. */
function ResultList({ rows }: { rows: DiscoverRowApi[] }) {
  const cards = toPerfumeCards(rows)
  return (
    <ol className="mt-4 border-y border-border text-[13px]">
      {cards.map((card, i) => {
        const row = rows[i]
        return (
          <li key={card.slug} className={LEDGER_ROW}>
            <span className="text-[10px] tabular-nums text-muted-foreground">{i + 1}</span>
            <span className="flex min-w-0 items-baseline gap-2">
              <i
                aria-hidden="true"
                className={cn(
                  'size-2 shrink-0 self-center rounded-full ring-1 ring-ink/35',
                  card.family ? FAMILY_PIGMENT_BG[card.family] : 'bg-transparent',
                )}
              />
              <Link
                to="/perfume/$slug"
                params={{ slug: card.slug }}
                className="font-display text-base [overflow-wrap:anywhere] hover:underline"
              >
                {card.name}
              </Link>
            </span>
            <span className={LEDGER_DETAIL}>
              {[card.brand, row?.accords.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}
              {row?.adjusted.map((line) => (
                <span
                  key={line.accord}
                  className={cn(
                    'ms-2 inline-block whitespace-nowrap',
                    line.met ? 'text-ink' : 'italic',
                  )}
                >
                  {adjustLabel(line)}
                </span>
              ))}
            </span>
            <span className="text-end text-[11px] tabular-nums text-ink">
              {row && <MatchPercent score={row.score} />}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function MatchPercent({ score }: { score: number }) {
  const percent = Math.round(score * 100)
  return <span aria-label={`match ${percent} percent`}>{percent}%</span>
}

interface QueryBoxProps extends DiscoverScreenProps {
  userId: string
}

/** Free text → the parser → page params; the chips below then edit what it read. */
function QueryBox({ params, onChange, userId }: QueryBoxProps) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(params.q ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A parse that lands after the user has moved on (a chip, back, a newer submit) is dropped.
  const page = JSON.stringify(toDiscoverSearch(params))
  const pageRef = useRef(page)
  // Set during render, not in an effect, so a resolving parse never reads a stale page.
  pageRef.current = page
  const submitRef = useRef(0)
  useEffect(
    () => () => {
      submitRef.current++
    },
    [],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    const q = text.trim()
    if (q === '') return
    const id = ++submitRef.current
    const startedOn = pageRef.current
    setBusy(true)
    setError(null)
    try {
      const parse = await queryClient.fetchQuery({
        queryKey: textParseKey(userId, q),
        queryFn: () => fetchTextParse(q),
        staleTime: Infinity,
      })
      if (id === submitRef.current && pageRef.current === startedOn) {
        onChange(fromParsedQuery(parse.query, q))
      }
    } catch (err) {
      if (id === submitRef.current) setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form role="search" onSubmit={(event) => void submit(event)} className="mb-10">
      <div className="flex gap-4">
        <input
          type="search"
          enterKeyHint="search"
          aria-label="Describe what you want"
          placeholder="like aventus but less smoky, for summer"
          maxLength={MAX_QUERY_TEXT}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={cn(
            'min-w-0 flex-1 border-b border-border bg-transparent py-2 font-display text-xl outline-none',
            'placeholder:text-muted-foreground/70 focus-visible:border-ink',
          )}
        />
        <button type="submit" disabled={busy} className={cn(CHIP, 'grid self-end py-1.5')}>
          {/* Both labels share one cell, so the button keeps its width while it reads. */}
          <span className={cn('col-start-1 row-start-1', busy && 'invisible')}>search</span>
          <span className={cn('col-start-1 row-start-1', !busy && 'invisible')}>reading…</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs italic text-muted-foreground">
          could not read that: {error}. edit the text and search again.
        </p>
      )}
    </form>
  )
}

/** Words of the typed text the parser could not use, so the user can rephrase or edit chips. */
function Ignored({ q, userId }: { q: string | undefined; userId: string }) {
  const parse = useTextParse(q, userId)
  const ignored = parse.data?.ignored ?? []
  if (ignored.length === 0) return null
  return (
    <p className="-mt-8 mb-10 text-xs italic text-muted-foreground">
      didn’t understand: {ignored.map((word) => `“${word}”`).join(', ')}
    </p>
  )
}

function Quiet({ title, detail, alert }: { title: string; detail?: string; alert?: boolean }) {
  return (
    <div className="max-w-[60ch]" role={alert ? 'alert' : undefined}>
      <p className="font-display text-2xl font-medium">{title}</p>
      {detail && <p className="mt-3 text-xs italic text-muted-foreground">{detail}</p>}
    </div>
  )
}

function SignedOut() {
  return (
    <div className="max-w-[300px]">
      <Quiet title="sign in to search perfumes" />
      <div className="mt-6">
        <SignInCard />
      </div>
    </div>
  )
}
