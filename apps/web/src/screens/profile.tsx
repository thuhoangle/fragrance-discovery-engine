import {
  MIN_BUCKET_WEARS,
  MIN_RATINGS,
  type AccordPull,
  type ForYouRow,
  type TasteProfile,
  type WearInsights,
  type WornPerfume,
} from '@fde/domain'
import { Link } from '@tanstack/react-router'
import { ErrorDetail } from '@/components/error-detail'
import { SignInCard } from '@/components/sign-in-card'
import { pigmentOf } from '@/lib/api'
import { accordPatternWords, favouriteWords, useWearInsights } from '@/lib/insights'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import {
  basisWords,
  becauseVerb,
  leanWords,
  sharePercent,
  sourceVerdict,
  useProfile,
  type ProfileStatus,
} from '@/lib/profile'
import { cn } from '@/lib/utils'

const LABEL = 'text-caption uppercase tracking-[0.26em] text-muted-foreground'

export function ProfileScreen() {
  const { status, profile, wishlistCount, error } = useProfile()
  return (
    <div className="py-16">
      <p
        className={cn(
          'mb-6 flex items-center gap-4 text-label tracking-[0.3em]',
          'text-muted-foreground uppercase',
        )}
      >
        03 — profile
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">Your taste</h1>
      {status === 'ready' && profile ? (
        profile.needed > 0 ? (
          <RateMore profile={profile} />
        ) : (
          <Insights profile={profile} wishlistCount={wishlistCount} />
        )
      ) : (
        <ProfileState status={status} error={error} />
      )}
      {/* Placed once the profile above has its final height, so it is never pushed down. */}
      {status !== 'loading' && status !== 'checking-session' && <WearSection />}
    </div>
  )
}

function WearSection() {
  const { status, insights, error } = useWearInsights()
  if (status === 'hidden' || status === 'loading') return null
  return (
    <section aria-labelledby="your-wears" className="mt-14 border-t border-border pt-10">
      <h2 id="your-wears" className={LABEL}>
        your wears
      </h2>
      {status === 'error' || !insights ? (
        <div role="alert">
          <p className="mt-3 text-xs italic text-muted-foreground">wear patterns unavailable.</p>
          <ErrorDetail error={error} className="mt-1" />
        </div>
      ) : (
        <WearPatterns insights={insights} />
      )}
    </section>
  )
}

function WearPatterns({ insights }: { insights: WearInsights }) {
  const { needed, wearCount, accords, favourites } = insights
  if (needed > 0) {
    return (
      <p className="mt-3 max-w-[60ch] text-sm text-muted-foreground">
        log {needed} more {needed === 1 ? 'wear' : 'wears'} to see what you reach for, and when.
        You have {wearCount}. A season or an occasion needs {MIN_BUCKET_WEARS} wears of its own
        before it says anything.
      </p>
    )
  }
  if (accords.length === 0 && favourites.length === 0) {
    return (
      <p className="mt-3 max-w-[60ch] text-sm text-muted-foreground">
        no clear pattern in your {wearCount} wears yet. Tag a season and an occasion when you log
        one, and patterns show once a season or occasion has {MIN_BUCKET_WEARS} wears.
      </p>
    )
  }
  return (
    <ul className="mt-4 grid gap-6 sm:grid-cols-2">
      {accords.map((pattern) => {
        const words = accordPatternWords(pattern)
        return (
          <li key={`${pattern.dimension}-${pattern.bucket}-${pattern.accord}`}>
            <p className="font-display text-xl">{words.headline}</p>
            <p className="mt-1 text-xs text-muted-foreground">{words.detail}</p>
            <WornList perfumes={pattern.perfumes} />
          </li>
        )
      })}
      {favourites.map((pattern) => {
        const words = favouriteWords(pattern)
        return (
          <li key={`${pattern.dimension}-${pattern.bucket}-favourite`}>
            <p className="font-display text-xl">
              {words.headline}{' '}
              <Link
                to="/perfume/$slug"
                params={{ slug: pattern.perfume.id }}
                className="underline decoration-border underline-offset-4"
              >
                {pattern.perfume.name}
              </Link>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{words.detail}</p>
          </li>
        )
      })}
    </ul>
  )
}

function WornList({ perfumes }: { perfumes: WornPerfume[] }) {
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      mostly{' '}
      {perfumes.map((perfume, i) => (
        <span key={perfume.id}>
          {i > 0 && ', '}
          <Link
            to="/perfume/$slug"
            params={{ slug: perfume.id }}
            className="text-foreground underline decoration-border underline-offset-4"
          >
            {perfume.name}
          </Link>{' '}
          ({perfume.count}×)
        </span>
      ))}
    </p>
  )
}

function RateMore({ profile }: { profile: TasteProfile }) {
  const { needed, ratingCount } = profile
  return (
    <section aria-labelledby="rate-more" className="mt-8 max-w-[60ch]">
      <h2 id="rate-more" className="font-display text-2xl font-medium">
        rate {needed} more {needed === 1 ? 'perfume' : 'perfumes'}
      </h2>
      <p className="mt-3 text-sm text-muted-foreground">
        A profile drawn from fewer than {MIN_RATINGS} ratings says more about chance than about
        you, so your taste and the perfumes picked for you wait until then. You have {ratingCount}.
      </p>
      <ol aria-hidden="true" className="mt-5 flex gap-1.5">
        {Array.from({ length: MIN_RATINGS }, (_, i) => (
          <li
            key={i}
            className={cn('size-2.5 rounded-full border border-ink', i < ratingCount && 'bg-ink')}
          />
        ))}
      </ol>
      <p className="mt-6 text-xs">
        <Link to="/onboarding" className="underline underline-offset-4">
          rate the starter perfumes →
        </Link>
        <span className="ms-2 text-muted-foreground">
          or give your verdict on any perfume page.
        </span>
      </p>
    </section>
  )
}

function Insights({ profile, wishlistCount }: { profile: TasteProfile; wishlistCount: number }) {
  const quiet = profile.liked.length === 0 && profile.disliked.length === 0
  return (
    <>
      {profile.lean && (
        <p className="mt-6 font-display text-2xl italic">{leanWords(profile.lean)}.</p>
      )}
      {quiet ? (
        <p className="mt-8 max-w-[60ch] text-sm text-muted-foreground">
          your ratings so far pull your taste no way yet: they are “meh”, or loves and dislikes
          that cancel out. Another love or dislike will tip it.
        </p>
      ) : (
        <div className="mt-10 grid gap-12 sm:grid-cols-2">
          {profile.liked.length > 0 && (
            <PullList id="drawn-to" title="drawn to" pulls={profile.liked} />
          )}
          {profile.disliked.length > 0 && (
            <PullList id="steer-away" title="steer away from" pulls={profile.disliked} />
          )}
        </div>
      )}
      {profile.forYou.length > 0 && <ForYou rows={profile.forYou} />}
      <p className={cn(LABEL, 'mt-12')}>
        {basisWords(profile.ratingCount, wishlistCount)}
        {profile.missing.length > 0 && ` · ${profile.missing.length} no longer in the catalogue`}
      </p>
    </>
  )
}

function PullList({ id, title, pulls }: { id: string; title: string; pulls: AccordPull[] }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={LABEL}>
        {title}
      </h2>
      <ul className="mt-4 grid gap-5">
        {pulls.map((pull) => (
          <li key={pull.name}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-display text-xl">{pull.name}</span>
              <span className="text-xs tabular-nums text-muted-foreground">
                {sharePercent(pull.share)}
              </span>
            </div>
            <div aria-hidden="true" className="mt-1.5 h-px bg-ink/15">
              <div
                className="h-px bg-ink"
                style={{ width: `${Math.min(100, Math.abs(pull.share) * 200)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              because of{' '}
              {pull.sources.map((source, i) => (
                <span key={source.id}>
                  {i > 0 && ', '}
                  <Link
                    to="/perfume/$slug"
                    params={{ slug: source.id }}
                    className="text-foreground underline decoration-border underline-offset-4"
                  >
                    {source.name}
                  </Link>{' '}
                  ({sourceVerdict(source)})
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ForYou({ rows }: { rows: ForYouRow[] }) {
  return (
    <section aria-labelledby="for-you" className="mt-14 border-t border-border pt-10">
      <h2 id="for-you" className={LABEL}>
        for you · not yet rated
      </h2>
      <ol className="mt-4 grid gap-6 sm:grid-cols-2">
        {rows.map((row) => (
          <ForYouItem key={row.id} row={row} />
        ))}
      </ol>
    </section>
  )
}

/** The previous source's verb, so "love A and love B" reads "love A and B". */
function verbBefore(row: ForYouRow, i: number): string | null {
  const previous = row.because[i - 1]
  return previous ? becauseVerb(previous) : null
}

function ForYouItem({ row }: { row: ForYouRow }) {
  const family = pigmentOf(row.family)
  return (
    <li>
      <p className={cn(LABEL, 'flex items-center gap-2')}>
        <span
          aria-hidden="true"
          className={cn(
            'size-2 shrink-0 rounded-full',
            family ? FAMILY_PIGMENT_BG[family] : 'border border-border',
          )}
        />
        {row.brand}
      </p>
      <Link
        to="/perfume/$slug"
        params={{ slug: row.id }}
        className="mt-1 block font-display text-2xl underline decoration-border underline-offset-4"
      >
        {row.name}
      </Link>
      {row.because.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          because you{' '}
          {row.because.map((source, i) => (
            <span key={source.id}>
              {i > 0 && ' and '}
              {becauseVerb(source) !== verbBefore(row, i) && `${becauseVerb(source)} `}
              <Link
                to="/perfume/$slug"
                params={{ slug: source.id }}
                className="text-foreground underline decoration-border underline-offset-4"
              >
                {source.name}
              </Link>
            </span>
          ))}
        </p>
      )}
      {row.accords.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">shares {row.accords.join(', ')}</p>
      )}
      {row.avoid.length > 0 && (
        <p className="mt-1 text-xs italic text-muted-foreground">
          also {row.avoid.join(', ')}, which you steer away from
        </p>
      )}
    </li>
  )
}

const STATE_TITLE: Record<Exclude<ProfileStatus, 'ready'>, string> = {
  'checking-session': 'opening…',
  loading: 'opening…',
  'signed-out': 'sign in to see your taste',
  error: 'profile unavailable',
}

function ProfileState({ status, error }: { status: ProfileStatus; error: Error | null }) {
  if (status === 'ready') return null
  return (
    <div className="mt-8 max-w-[60ch]" role={status === 'error' ? 'alert' : undefined}>
      <p className="font-display text-2xl font-medium">{STATE_TITLE[status]}</p>
      {status === 'error' && <ErrorDetail error={error} />}
      {status === 'signed-out' && (
        <div className="mt-6 max-w-[300px]">
          <SignInCard />
        </div>
      )}
    </div>
  )
}
