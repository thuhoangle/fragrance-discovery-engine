import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FAMILY_PIGMENT_BG, FAMILY_PIGMENT_TEXT } from '@/lib/pigments'
import { STUB_PERFUMES } from '@/lib/stub-data'

export const Route = createFileRoute('/onboarding')({
  component: OnboardingPage,
})

const RATINGS = ['love', 'like', 'meh', 'dislike'] as const
type Rating = (typeof RATINGS)[number]

function OnboardingPage() {
  const starter = STUB_PERFUMES.slice(0, 8)
  const [ratings, setRatings] = useState<Partial<Record<string, Rating>>>({})
  const ratedCount = Object.keys(ratings).length

  function choose(id: string, rating: Rating) {
    setRatings((prev) => ({ ...prev, [id]: rating }))
  }

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        05 — onboarding
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display max-w-[24ch] text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
        Rate để máy bắt đầu <em className="text-stone">hiểu</em> bạn.
      </h1>
      <p className="mt-6 max-w-[60ch] text-[15px] text-muted-foreground">
        Chấm 8–10 perfume khởi đầu. Bản chọn này chỉ nằm trong state local của
        trang (placeholder) — khi có Supabase (slice ③), chúng được lưu về profile
        và nuôi "taste map" đầu tiên.
      </p>

      <p className="mt-10 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        {ratedCount} of {starter.length} rated
      </p>
      <div className="mt-4 grid gap-3">
        {starter.map((perfume) => {
          const current = ratings[perfume.id]
          return (
            <Card key={perfume.id}>
              <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="flex items-center gap-4">
                  <div
                    className={`h-10 w-10 shrink-0 border border-border ${FAMILY_PIGMENT_BG[perfume.family]}`}
                  >
                    <span
                      className={`block px-2 pt-1 text-[8px] uppercase tracking-[0.14em] ${FAMILY_PIGMENT_TEXT[perfume.family]}`}
                    >
                      {perfume.family}
                    </span>
                  </div>
                  <div>
                    <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
                      {perfume.house}
                    </p>
                    <p className="font-display text-xl font-medium tracking-tight">{perfume.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {RATINGS.map((rating) => (
                    <Button
                      key={rating}
                      type="button"
                      variant={current === rating ? 'default' : 'outline'}
                      size="sm"
                      aria-pressed={current === rating}
                      onClick={() => choose(perfume.id, rating)}
                      className="text-[10px] uppercase tracking-[0.2em]"
                    >
                      {rating}
                    </Button>
                  ))}
                </div>
              </div>
            </Card>
          )
        })}
      </div>

      <p className="mt-8 max-w-[60ch] text-sm text-muted-foreground">
        Đủ 8 lựa chọn, placeholder này sẽ chuyển sang "taste map đầu tiên" — stub,
        chưa có backend.
      </p>
      <Badge variant="outline" className="mt-4">
        stub · local state chỉ — chưa lưu đâu cả
      </Badge>
    </div>
  )
}