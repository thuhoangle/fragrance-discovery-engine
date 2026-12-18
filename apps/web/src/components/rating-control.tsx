import { QuietLink } from '@/components/quiet-link'
import { Rating } from '@/components/rating'
import { useRatingMutations, useRatings } from '@/lib/ratings'

/** Rate this perfume, change the rating, or clear it. */
export function RatingControl({ slug, name }: { slug: string; name: string }) {
  const ratings = useRatings()
  const mutations = useRatingMutations()

  if (ratings.status === 'signed-out') {
    return <p className="text-xs italic text-muted-foreground">sign in to rate it.</p>
  }
  if (ratings.status === 'error') {
    return (
      <p role="alert" className="text-xs italic text-muted-foreground">
        {ratings.error?.message}
      </p>
    )
  }
  if (ratings.status === 'checking-session' || ratings.status === 'loading') {
    return <p className="text-xs italic text-muted-foreground">checking your rating…</p>
  }

  const current = ratings.bySlug.get(slug)
  const busy = mutations.pending

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-caption uppercase tracking-[0.26em] text-muted-foreground">
        {current ? 'your verdict' : 'give your verdict'}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-6">
        <Rating
          value={current?.verdict ?? null}
          label={name}
          disabled={busy}
          onRate={(value) => {
            if (value !== 'notyet' && value !== current?.verdict) {
              mutations.rate({ slug, verdict: value })
            }
          }}
        />
        {current && (
          <QuietLink disabled={busy} onClick={() => mutations.clear(current.fragranceId)}>
            clear
          </QuietLink>
        )}
      </div>
      {mutations.error && (
        <p role="alert" className="text-xs italic text-muted-foreground">
          {mutations.error.message}
        </p>
      )}
    </div>
  )
}
