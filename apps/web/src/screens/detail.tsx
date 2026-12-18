import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { FilterUpdate, PerfumeFilter } from '@fde/domain'
import { ErrorDetail } from '@/components/error-detail'
import { NotePyramid } from '@/components/note-pyramid'
import { QuietLink } from '@/components/quiet-link'
import { RatingControl } from '@/components/rating-control'
import { SignInCard } from '@/components/sign-in-card'
import { SimilarFilters } from '@/components/similar-filters'
import { SimilarPanel } from '@/components/similar-panel'
import { Still } from '@/components/still'
import { WardrobeControl } from '@/components/wardrobe-control'
import { WearLogPanel } from '@/components/wear-log-panel'
import {
  isUnauthorized,
  toPyramid,
  toSimilarRows,
  usePerfume,
  useSimilar,
  type PerfumeApi,
} from '@/lib/api'
import { recoverFromUnauthorized, useSession } from '@/lib/auth'

interface DetailScreenProps {
  slug: string
  filter: PerfumeFilter
  onFilterChange: (update: FilterUpdate) => void
}

export function DetailScreen({ slug, filter, onFilterChange }: DetailScreenProps) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const perfume = usePerfume(slug, userId)
  const similar = useSimilar(slug, userId, filter)
  const signedOut = !loading && userId === null
  const unauthorized = isUnauthorized(perfume.error)
  // errorUpdatedAt changes on every failed fetch, so a second 401 runs the recovery again.
  useUnauthorizedRecovery(slug, userId, unauthorized ? perfume.errorUpdatedAt : null)

  return (
    <div className="py-8">
      <Still variant="detail" height={240} />
      {perfume.data ? (
        <PerfumeBody
          perfume={perfume.data}
          similar={similar}
          filter={filter}
          onFilterChange={onFilterChange}
        />
      ) : signedOut ? (
        <SignInPrompt />
      ) : (
        <div className="mt-6">
          <h1 className="font-display text-5xl font-medium leading-none">
            {perfume.isError && !unauthorized ? 'perfume unavailable' : 'opening…'}
          </h1>
          {perfume.isError && !unauthorized && (
            <ErrorDetail error={perfume.error} />
          )}
        </div>
      )}
    </div>
  )
}

/** A 401 with a session: refresh once and refetch, then sign out locally if it happens again. */
function useUnauthorizedRecovery(slug: string, userId: string | null, failedAt: number | null) {
  const queryClient = useQueryClient()
  const refreshed = useRef(false)
  useEffect(() => {
    if (failedAt === null || userId === null) return
    const alreadyRefreshed = refreshed.current
    refreshed.current = true
    void recoverFromUnauthorized(alreadyRefreshed).then(() =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['perfume', slug] }),
        queryClient.invalidateQueries({ queryKey: ['similar', slug] }),
      ]),
    )
  }, [failedAt, userId, slug, queryClient])
}

function SignInPrompt() {
  return (
    <div className="mt-6 max-w-md">
      <h1 className="font-display text-5xl font-medium leading-none">sign in to open this perfume</h1>
      <p className="mt-3 text-xs italic text-muted-foreground">
        the catalogue is invite-only for now. sign in with your invited email to see its notes and
        similar perfumes.
      </p>
      <div className="mt-6">
        <SignInCard />
      </div>
    </div>
  )
}

function byline(perfume: PerfumeApi): string {
  return [perfume.brand, perfume.concentration, perfume.releaseYear]
    .filter((part) => part !== null && part !== '')
    .join(' · ')
}

function PerfumeBody({
  perfume,
  similar,
  filter,
  onFilterChange,
}: {
  perfume: PerfumeApi
  similar: ReturnType<typeof useSimilar>
  filter: PerfumeFilter
  onFilterChange: (update: FilterUpdate) => void
}) {
  const [showNotes, setShowNotes] = useState(false)
  const { tiers, more } = toPyramid(perfume.notes)
  const leadAccords = perfume.accords.slice(0, 3).map((a) => a.name)

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-medium leading-none">{perfume.name}</h1>
          <p className="mt-2 text-caption uppercase tracking-[0.3em] text-muted-foreground">
            {byline(perfume)}
          </p>
        </div>
        {leadAccords.length > 0 && (
          <p className="text-end font-display text-base italic text-muted-foreground">
            {leadAccords.join(', ')}.
          </p>
        )}
      </div>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {tiers.length > 0 ? (
            <>
              <NotePyramid tiers={tiers} />
              <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
                the smell changes as it wears. that's the point.
              </p>
            </>
          ) : (
            <p className="text-center font-display text-sm italic text-muted-foreground">
              {more.length > 0
                ? 'its notes are listed without an order.'
                : 'no notes listed for this one yet.'}
            </p>
          )}
          {showNotes && (
            <p className="mx-auto mt-3 max-w-md text-center text-xs text-muted-foreground">
              {more.join(' · ')}
            </p>
          )}
          {more.length > 0 && (
            <div className="mt-2 flex justify-center">
              <QuietLink onClick={() => setShowNotes((v) => !v)} expanded={showNotes}>
                {showNotes ? '− fewer notes' : `+${more.length} more notes`} →
              </QuietLink>
            </div>
          )}
          <div className="mt-6">
            <WardrobeControl slug={perfume.slug} name={perfume.name} />
          </div>
          <div className="mt-6">
            <RatingControl slug={perfume.slug} name={perfume.name} />
          </div>
          <div className="mx-auto mt-8 max-w-md">
            <WearLogPanel slug={perfume.slug} name={perfume.name} />
          </div>
          <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
            no perfume vocabulary needed.
          </p>
        </div>
        <div className="flex min-w-0">
          {similar.isError ? (
            <div className="flex h-full min-w-0 flex-1 flex-col justify-center gap-1 pt-6 text-xs italic text-muted-foreground">
              {/* Keep the filter controls: the filter in the URL may be what failed. */}
              <SimilarFilters filter={filter} onChange={onFilterChange} />
              <p className="text-caption uppercase tracking-[0.24em]">similar unavailable</p>
              <ErrorDetail error={similar.error} className="mt-0" />
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <SimilarPanel
                rows={similar.data ? toSimilarRows(similar.data.rows) : []}
                baseSlug={perfume.slug}
                baseName={perfume.name}
                filter={filter}
                onFilterChange={onFilterChange}
                candidates={similar.data?.candidates ?? null}
                refreshing={similar.isPlaceholderData}
              />
            </div>
          )}
        </div>
      </div>
    </>
  )
}
