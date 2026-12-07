import { useState } from 'react'
import { SYCOMORE } from '@/data'
import { NotePyramid } from '@/components/note-pyramid'
import { QuietLink } from '@/components/quiet-link'
import { SimilarPanel } from '@/components/similar-panel'
import { Still } from '@/components/still'
import { toSimilarRows, useSimilar, whyForTopMatch } from '@/lib/api'

export function DetailScreen({ perfumeId = 'sycomore' }: { perfumeId?: string }) {
  const [added, setAdded] = useState(false)
  const [logged, setLogged] = useState(false)
  const [showNotes, setShowNotes] = useState(false)

  // Slice ②: the Similar panel now ranks through the Hono API (which runs the
  // math in @fde/domain) instead of the hardcoded stub rows in data.ts.
  const similar = useSimilar(perfumeId)

  return (
    <div className="py-8">
      <Still variant="detail" height={240} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl font-medium leading-none">{SYCOMORE.name}</h1>
          <p className="mt-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {SYCOMORE.brand} · {SYCOMORE.concentration} · {SYCOMORE.year}
          </p>
        </div>
        <p className="text-right font-display text-base italic text-muted-foreground">
          smoke, roots,
          <br />
          and a little dignity.
        </p>
      </div>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <NotePyramid tiers={SYCOMORE.tiers} />
          <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
            the smell changes as it wears. that's the point.
          </p>
          {showNotes && (
            <p className="mx-auto mt-3 max-w-md text-center text-xs text-muted-foreground">
              {SYCOMORE.moreNotes.join(' · ')}
            </p>
          )}
          <div className="mt-2 flex justify-center">
            <QuietLink onClick={() => setShowNotes((v) => !v)} expanded={showNotes}>
              {showNotes ? '− fewer notes' : '+9 more notes'} →
            </QuietLink>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-6">
            <QuietLink onClick={() => setAdded((v) => !v)} pressed={added}>
              {added ? 'in your wardrobe ✓' : 'add to wardrobe'} →
            </QuietLink>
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
              <p className="text-[10px] uppercase tracking-[0.24em]">
                similar unavailable
              </p>
              <p>{String(similar.error)}</p>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <SimilarPanel rows={similar.data ? toSimilarRows(similar.data.rows) : []} why={similar.data ? whyForTopMatch(similar.data.rows) : []} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
