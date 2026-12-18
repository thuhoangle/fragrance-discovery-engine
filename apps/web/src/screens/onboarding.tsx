import { useState } from 'react'
import { ErrorDetail } from '@/components/error-detail'
import { Bloom } from '@/components/bloom'
import { Rating, type RatingValue } from '@/components/rating'
import { QuietLink } from '@/components/quiet-link'
import { SignInCard } from '@/components/sign-in-card'
import { Still } from '@/components/still'
import { usePerfumeList, type ListStatus, type PerfumeCard } from '@/lib/perfume-list'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { useRatingMutations, useRatings } from '@/lib/ratings'
import { cn } from '@/lib/utils'

/** Eight well-known scents, one per pigment family, all active in the corpus. */
export const STARTER_SLUGS = [
  'santal-33-le-labo',
  'sauvage-dior',
  'la-vie-est-belle-lancome',
  'aventus-creed',
  'tobacco-vanille-tom-ford',
  'tuscan-leather-tom-ford',
  'black-opium-yves-saint-laurent',
  'acqua-di-gio-profondo-giorgio-armani',
] as const

const pad = (n: number) => String(n).padStart(2, '0')

const FLOWER_AT = 3
const COUNT_WORDS = ['', 'one', 'two', 'three'] as const

function bloomLine(rated: number): string {
  const left = FLOWER_AT - rated
  return left > 0 ? `${COUNT_WORDS[left]} more and it's a flower.` : "it's a flower now."
}

export function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const starter = usePerfumeList(STARTER_SLUGS)
  const saved = useRatings()
  const mutations = useRatingMutations()
  const [index, setIndex] = useState(0)
  // This visit's answers, shown before the refetch lands; saved ratings fill the rest.
  const [answers, setAnswers] = useState<Record<string, RatingValue>>({})
  const [saveError, setSaveError] = useState<Error | null>(null)
  const perfumes = starter.perfumes
  const total = starter.status === 'ready' ? perfumes.length : STARTER_SLUGS.length
  const bloomFamily = perfumes[Math.max(0, index - 1)]?.family ?? null

  const savedVerdict = (slug: string) => saved.bySlug.get(slug)?.verdict ?? null
  // A skip saves nothing, so an earlier saved answer still shows through it.
  const shown = (slug: string): RatingValue | null => {
    const answer = answers[slug]
    if (answer && answer !== 'notyet') return answer
    return savedVerdict(slug) ?? answer ?? null
  }
  const rated = perfumes.filter((p) => {
    const value = shown(p.slug)
    return value !== null && value !== 'notyet'
  }).length

  const rate = (slug: string, value: RatingValue) => {
    setAnswers((current) => ({ ...current, [slug]: value }))
    if (value !== 'notyet' && value !== savedVerdict(slug)) {
      setSaveError(null)
      void mutations.rate({ slug, verdict: value }).then((error) => {
        if (!error) return
        // Fall back to whatever the server holds, so a lost save isn't counted.
        setAnswers((current) => {
          const { [slug]: _failed, ...rest } = current
          return rest
        })
        setSaveError(error)
      })
    }
    setIndex((current) => current + 1)
  }
  const problem = saveError ?? (saved.status === 'error' ? saved.error : null)

  if (starter.status === 'ready' && index >= perfumes.length) {
    return (
      <div className="py-16 text-center">
        <div className="flex justify-center">
          <Bloom family={bloomFamily} size={230} />
        </div>
        <h1 className="mt-10 font-display text-4xl font-medium">your taste, forming.</h1>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {rated} of {total} scents rated. your first map is ready.
        </p>
        <SaveProblem error={problem} />
        <div className="mt-8">
          <QuietLink onClick={onFinish}>see your map →</QuietLink>
        </div>
      </div>
    )
  }

  const perfume = perfumes[index]

  return (
    <div className="grid gap-10 py-8 lg:grid-cols-[1fr_340px] lg:gap-0 lg:py-0">
      <div className="lg:py-10 lg:pe-11">
        <p className="text-caption uppercase tracking-[0.3em] text-muted-foreground">
          onboarding · {pad(rated)} / {pad(total)} rated
        </p>
        <div className="mt-4">
          <Still variant="onboarding" height={280} />
        </div>
        {perfume ? (
          <>
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
              <h1 className="font-display text-4xl font-medium">{perfume.name}</h1>
              <p className="text-caption uppercase tracking-[0.24em] text-muted-foreground">
                {perfume.byline}
              </p>
            </div>
            <div className="mt-4">
              <Rating
                value={shown(perfume.slug)}
                onRate={(value) => rate(perfume.slug, value)}
                label={perfume.name}
                skippable
              />
            </div>
            <SaveProblem error={problem} />
            <Tracker perfumes={perfumes} index={index} />
          </>
        ) : (
          <StarterState status={starter.status} error={starter.error} />
        )}
        <p className="mt-4 font-display text-sm italic text-muted-foreground">
          no right answers. after {total}, you'll see your first taste map.
        </p>
        <div className="mt-3">
          <QuietLink onClick={onFinish}>skip for now →</QuietLink>
        </div>
      </div>
      <aside className="flex flex-col items-center border-t border-border pt-8 lg:border-s lg:border-t-0 lg:ps-9 lg:pt-10">
        <div className="w-full max-w-[300px]">
          <p className="text-caption uppercase tracking-[0.3em] text-muted-foreground">
            your scent identity
          </p>
          <div className="mt-3">
            <SignInCard />
          </div>
        </div>
        <p className="mt-8 text-caption uppercase tracking-[0.3em] text-muted-foreground">
          your bloom · {pad(rated)} / {pad(total)}
        </p>
        <div className={rated === 0 ? 'mt-6 opacity-40' : 'mt-6'}>
          <Bloom family={bloomFamily} size={220} />
        </div>
        <p className="mt-6 text-center font-display text-base italic text-muted-foreground">
          each rating drips a pigment in.
          <br />
          {bloomLine(rated)}
        </p>
      </aside>
    </div>
  )
}

function SaveProblem({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <p role="alert" className="mt-3 text-xs italic text-muted-foreground">
      {error.message}
    </p>
  )
}

function Tracker({ perfumes, index }: { perfumes: PerfumeCard[]; index: number }) {
  return (
    <div className="mt-5 flex gap-2" aria-hidden="true">
      {perfumes.map((item, i) => (
        <span
          key={item.slug}
          className={cn(
            'h-9 w-9 border border-border',
            item.family ? FAMILY_PIGMENT_BG[item.family] : 'bg-paper-2',
            'opacity-55',
            i === index && 'border-ink opacity-100',
          )}
        />
      ))}
    </div>
  )
}

const STATE_COPY: Record<Exclude<ListStatus, 'ready'>, { title: string; body: string }> = {
  'checking-session': { title: 'opening…', body: '' },
  loading: { title: 'opening…', body: '' },
  'signed-out': {
    title: 'sign in to start',
    body: 'the starter scents load once you are signed in.',
  },
  error: { title: 'starter scents unavailable', body: '' },
  empty: { title: 'no starter scents yet', body: 'none of the starter scents are in the catalogue.' },
}

function StarterState({ status, error }: { status: ListStatus; error: Error | null }) {
  if (status === 'ready') return null
  const copy = STATE_COPY[status]
  const body = copy.body
  const waiting = status === 'loading' || status === 'checking-session'
  return (
    <div className="mt-4" role={status === 'error' ? 'alert' : undefined}>
      <h1 className="font-display text-4xl font-medium">{copy.title}</h1>
      {body && <p className="mt-3 text-xs italic text-muted-foreground">{body}</p>}
      {status === 'error' && <ErrorDetail error={error} />}
      {waiting && (
        // The rating row and tracker's own size, so the copy below holds still when they land.
        <div aria-hidden="true" className="invisible">
          <div className="mt-4">
            <Rating value={null} onRate={() => {}} label="" skippable disabled />
          </div>
          <div className="mt-5 flex gap-2">
            {STARTER_SLUGS.map((slug) => (
              <span key={slug} className="h-9 w-9" />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
