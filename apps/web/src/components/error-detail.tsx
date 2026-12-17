import { cn } from '@/lib/utils'

/** What failed, plus the way out: every error state ends in a reload. */
export function ErrorDetail({ error, className }: { error: unknown; className?: string }) {
  return (
    <p className={cn('mt-3 text-xs italic text-muted-foreground', className)}>
      {String(error)}{' '}
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="not-italic underline decoration-border underline-offset-4 hover:decoration-current"
      >
        try again
      </button>
    </p>
  )
}
