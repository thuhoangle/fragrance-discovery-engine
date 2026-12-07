import { useState } from 'react'
import { STARTER } from '@/data'
import { Bloom } from '@/components/bloom'
import { Rating, type RatingValue } from '@/components/rating'
import { QuietLink } from '@/components/quiet-link'
import { SignInCard } from '@/components/sign-in-card'
import { Still } from '@/components/still'
import { cn } from '@/lib/utils'

export function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const [index, setIndex] = useState(0)
  const [ratings, setRatings] = useState<Record<string, RatingValue>>({})
  const rated = Object.values(ratings).filter((v) => v !== 'notyet').length
  const done = index >= STARTER.length
  const perfume = STARTER[Math.min(index, STARTER.length - 1)]
  const bloomFamily = STARTER[Math.max(0, index - 1)].family

  const rate = (value: RatingValue) => {
    setRatings((current) => ({ ...current, [perfume.id]: value }))
    setIndex((current) => current + 1)
  }

  if (done) {
    return (
      <div className="py-16 text-center">
        <div className="flex justify-center">
          <Bloom family={bloomFamily} size={230} />
        </div>
        <h1 className="mt-10 font-display text-4xl font-medium">your taste, forming.</h1>
        <p className="mt-3 text-[15px] text-muted-foreground">
          eight scents in. your first map is ready.
        </p>
        <div className="mt-8">
          <QuietLink onClick={onFinish}>see your map →</QuietLink>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-10 py-8 lg:grid-cols-[1fr_340px] lg:gap-0 lg:py-0">
      <div className="lg:py-10 lg:pr-11">
        <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          onboarding · {String(rated).padStart(2, '0')} / 08 rated
        </p>
        <div className="mt-4">
          <Still variant="onboarding" height={280} />
        </div>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-display text-4xl font-medium">{perfume.name}</h1>
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            {perfume.brand} · {perfume.concentration} · {perfume.year}
          </p>
        </div>
        <div className="mt-4">
          <Rating value={ratings[perfume.id] ?? null} onRate={rate} label={perfume.name} />
        </div>
        <div className="mt-5 flex gap-2" aria-hidden="true">
          {STARTER.map((item, i) => (
            <span
              key={item.id}
              className={cn(
                'h-9 w-9 border border-border bg-gradient-to-br from-[#D8D2C4] to-[#A79E8F]',
                'opacity-55',
                i === index && 'border-ink opacity-100',
              )}
            />
          ))}
        </div>
        <p className="mt-4 font-display text-sm italic text-muted-foreground">
          no right answers. after eight, you'll see your first taste map.
        </p>
        <div className="mt-3">
          <QuietLink onClick={onFinish}>skip for now →</QuietLink>
        </div>
      </div>
      <aside className="flex flex-col items-center border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-9 lg:pt-10">
        <div className="w-full max-w-[300px]">
          <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            your scent identity
          </p>
          <div className="mt-3">
            <SignInCard />
          </div>
        </div>
        <p className="mt-8 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          your bloom · {String(rated).padStart(2, '0')} / 08
        </p>
        <div className={rated === 0 ? 'mt-6 opacity-40' : 'mt-6'}>
          <Bloom family={bloomFamily} size={220} />
        </div>
        <p className="mt-6 text-center font-display text-base italic text-muted-foreground">
          each rating drips a pigment in.
          <br />
          three more and it's a flower.
        </p>
      </aside>
    </div>
  )
}
