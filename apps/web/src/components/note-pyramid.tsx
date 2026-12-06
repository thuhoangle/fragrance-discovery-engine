import type { PyramidTier } from '@/data'
import { cn } from '@/lib/utils'

const TONE: Record<PyramidTier['tone'], string> = {
  1: 'w-[46%] border-t border-border bg-[#DCD6C9]',
  2: 'w-[72%] bg-[#B3AA9A]',
  3: 'w-full bg-stone',
}

export function NotePyramid({ tiers }: { tiers: PyramidTier[] }) {
  return (
    <div className="flex flex-col items-center gap-[2px] pt-2">
      {tiers.map((tier) => (
        <div key={tier.pos} className={cn('flex h-14 items-center px-4', TONE[tier.tone])}>
          <span className="flex items-baseline gap-2 whitespace-nowrap">
            <span
              className={cn(
                'text-[8px] uppercase tracking-[0.26em]',
                tier.tone === 3 ? 'text-paper/80' : 'text-ink/60',
              )}
            >
              {tier.pos}
            </span>
            <span className={cn('font-display text-xl', tier.tone === 3 && 'text-paper')}>
              {tier.name}
            </span>
          </span>
        </div>
      ))}
    </div>
  )
}
