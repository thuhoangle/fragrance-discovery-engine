import type { PyramidTier } from '@/data'
import { cn } from '@/lib/utils'

const TONE: Record<PyramidTier['tone'], string> = {
  // The min widths keep a long note on two lines at 320px instead of past the viewport.
  1: 'w-[46%] min-w-44 border-t border-border bg-[#DCD6C9]',
  2: 'w-[72%] min-w-56 bg-[#B3AA9A]',
  3: 'w-full bg-stone',
}

export function NotePyramid({ tiers }: { tiers: PyramidTier[] }) {
  return (
    <div className="flex flex-col items-center gap-[2px] pt-2">
      {tiers.map((tier) => (
        <div
          key={tier.pos}
          className={cn('flex min-h-14 max-w-full items-center px-4 py-2', TONE[tier.tone])}
        >
          <span className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-2">
            <span
              className={cn(
                'shrink-0 text-micro uppercase tracking-[0.26em]',
                tier.tone === 3 ? 'text-paper/80' : 'text-ink/60',
              )}
            >
              {tier.pos}
            </span>
            <span
              className={cn(
                'min-w-0 text-center font-display text-xl leading-tight',
                tier.tone === 3 && 'text-paper',
              )}
            >
              {tier.name}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}
