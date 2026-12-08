import { useState } from 'react'
import { NotePyramid } from '@/components/note-pyramid'
import { QuietLink } from '@/components/quiet-link'
import { RatingControl } from '@/components/rating-control'
import { SimilarPanel } from '@/components/similar-panel'
import { Still } from '@/components/still'
import { WardrobeControl } from '@/components/wardrobe-control'
import {
  toPyramid,
  toSimilarRows,
  usePerfume,
  useSimilar,
  whyForTopMatch,
  type PerfumeApi,
} from '@/lib/api'

export function DetailScreen({ slug }: { slug: string }) {
  const perfume = usePerfume(slug)
  const similar = useSimilar(slug)

  return (
    <div className="py-8">
      <Still variant="detail" height={240} />
      {perfume.data ? (
        <PerfumeBody perfume={perfume.data} similar={similar} />
      ) : (
        <div className="mt-6">
          <h1 className="font-display text-5xl font-medium leading-none">
            {perfume.isError ? 'perfume unavailable' : 'opening…'}
          </h1>
          {perfume.isError && (
            <p className="mt-3 text-xs italic text-muted-foreground">{String(perfume.error)}</p>
          )}
        </div>
      )}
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
}: {
  perfume: PerfumeApi
  similar: ReturnType<typeof useSimilar>
}) {
  const [logged, setLogged] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const { tiers, more } = toPyramid(perfume.notes)
  const leadAccords = perfume.accords.slice(0, 3).map((a) => a.name)

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-medium leading-none">{perfume.name}</h1>
          <p className="mt-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {byline(perfume)}
          </p>
        </div>
        {leadAccords.length > 0 && (
          <p className="text-right font-display text-base italic text-muted-foreground">
            {leadAccords.join(', ')}.
          </p>
        )}
      </div>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <NotePyramid tiers={tiers} />
          <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
            the smell changes as it wears. that's the point.
          </p>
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
          <div className="mt-6 flex flex-wrap justify-center gap-6">
            <QuietLink onClick={() => setLogged((v) => !v)} pressed={logged}>
              {logged ? 'logged today ✓' : "log today's wear"} →
            </QuietLink>
          </div>
          <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
            no perfume vocabulary needed.
          </p>
        </div>
        <div className="flex min-w-0">
          {similar.isError ? (
            <div className="flex h-full flex-col justify-center gap-1 pt-6 text-xs italic text-muted-foreground">
              <p className="text-[10px] uppercase tracking-[0.24em]">similar unavailable</p>
              <p>{String(similar.error)}</p>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <SimilarPanel
                rows={similar.data ? toSimilarRows(similar.data.rows) : []}
                why={similar.data ? whyForTopMatch(similar.data.rows) : []}
              />
            </div>
          )}
        </div>
      </div>
    </>
  )
}
