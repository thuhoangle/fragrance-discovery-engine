import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function QuietLink({
  children,
  onClick,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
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