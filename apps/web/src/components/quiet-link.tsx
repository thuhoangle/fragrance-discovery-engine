import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface QuietLinkProps {
  children: ReactNode
  onClick?: () => void
  className?: string
  expanded?: boolean
  pressed?: boolean
}

export function QuietLink({ children, onClick, className, expanded, pressed }: QuietLinkProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      aria-pressed={pressed}
      className={cn(
        'text-[10px] uppercase tracking-[0.26em] underline underline-offset-4',
        'decoration-ink/40 hover:decoration-ink',
        className,
      )}
    >
      {children}
    </button>
  )
}
