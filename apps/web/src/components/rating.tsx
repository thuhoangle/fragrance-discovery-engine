import type { KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export type RatingValue = 'love' | 'like' | 'meh' | 'dislike' | 'notyet'

const OPTIONS: { value: RatingValue; label: string }[] = [
  { value: 'love', label: 'LOVE' },
  { value: 'like', label: 'LIKE' },
  { value: 'meh', label: 'MEH' },
  { value: 'dislike', label: 'DISLIKE' },
  { value: 'notyet', label: 'NOT YET' },
]

interface RatingProps {
  value: RatingValue | null
  onRate: (value: RatingValue) => void
  label: string
}

export function Rating({ value, onRate, label }: RatingProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    if (!forward && !back) return
    event.preventDefault()
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
    )
    const current = buttons.findIndex((button) => button === document.activeElement)
    const next = buttons[(current + (forward ? 1 : -1) + buttons.length) % buttons.length]
    if (!next) return
    next.focus()
    onRate(next.dataset.value as RatingValue)
  }

  return (
    <div className="flex flex-wrap items-center gap-6" role="radiogroup" aria-label={`Rate ${label}`} onKeyDown={onKeyDown}>
      {OPTIONS.map((option, i) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            data-value={option.value}
            tabIndex={selected || (!value && i === 0) ? 0 : -1}
            onClick={() => onRate(option.value)}
            className={cn(
              'flex items-center gap-2 text-[10px] uppercase tracking-[0.2em]',
              selected ? 'text-ink' : 'text-muted-foreground hover:text-ink',
            )}
          >
            <i
              aria-hidden="true"
              className={cn(
                'inline-block size-[9px] rounded-full border border-current',
                selected && 'bg-ink text-ink',
              )}
            />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
