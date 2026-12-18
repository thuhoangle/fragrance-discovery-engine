import { useRef, useState, type KeyboardEvent } from 'react'
import type { Verdict } from '@/lib/ratings'
import { cn } from '@/lib/utils'

/** `notyet` is the onboarding skip: it is shown as chosen but never saved. */
export type RatingValue = Verdict | 'notyet'

const VERDICT_OPTIONS: { value: RatingValue; label: string }[] = [
  { value: 'love', label: 'LOVE' },
  { value: 'like', label: 'LIKE' },
  { value: 'meh', label: 'MEH' },
  { value: 'dislike', label: 'DISLIKE' },
]
const SKIP_OPTION = { value: 'notyet', label: 'NOT YET' } as const

interface RatingProps {
  value: RatingValue | null
  onRate: (value: RatingValue) => void
  label: string
  skippable?: boolean
  disabled?: boolean
}

export function Rating({ value, onRate, label, skippable = false, disabled = false }: RatingProps) {
  const nodes = useRef<(HTMLButtonElement | null)[]>([])
  const [active, setActive] = useState(0)
  const options = skippable ? [...VERDICT_OPTIONS, SKIP_OPTION] : VERDICT_OPTIONS

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    if (!forward && !back) return
    event.preventDefault()
    const next = (active + (forward ? 1 : -1) + options.length) % options.length
    setActive(next)
    nodes.current[next]?.focus()
  }

  return (
    <div
      className="flex flex-wrap items-center gap-6"
      role="radiogroup"
      aria-label={`Rate ${label}`}
      onKeyDown={onKeyDown}
    >
      {options.map((option, i) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            ref={(node) => {
              nodes.current[i] = node
            }}
            tabIndex={i === active ? 0 : -1}
            onFocus={() => setActive(i)}
            disabled={disabled}
            onClick={() => onRate(option.value)}
            className={cn(
              'flex items-center gap-2 text-caption uppercase tracking-[0.2em] disabled:opacity-50',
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
