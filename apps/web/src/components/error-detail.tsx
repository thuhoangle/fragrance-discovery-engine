import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'

/** The error in plain words: what the reader can act on, not the status code. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError && error.status >= 500) return 'the server had a problem.'
  if (error instanceof TypeError) return 'couldn’t reach the server. check your connection.'
  if (error instanceof ApiError) return `${error.message}.`
  return String(error)
}

/** What failed, plus the way out: every error state ends in a reload. */
export function ErrorDetail({ error, className }: { error: unknown; className?: string }) {
  return (
    <p className={cn('mt-3 text-xs italic text-muted-foreground', className)}>
      {errorText(error)}{' '}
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
