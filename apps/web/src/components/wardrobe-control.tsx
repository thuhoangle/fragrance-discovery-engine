import { QuietLink } from '@/components/quiet-link'
import {
  useWardrobe,
  useWardrobeMutations,
  WARDROBE_STATUSES,
  type WardrobeStatus,
} from '@/lib/wardrobe'
import { cn } from '@/lib/utils'

/** Add this perfume to the wardrobe, or change / drop its status if it is already there. */
export function WardrobeControl({ slug, name }: { slug: string; name: string }) {
  const wardrobe = useWardrobe()
  const mutations = useWardrobeMutations()

  if (wardrobe.status === 'signed-out') {
    return (
      <p className="text-xs italic text-muted-foreground">sign in to add it to your wardrobe.</p>
    )
  }
  if (wardrobe.status === 'error') {
    return (
      <p role="alert" className="text-xs italic text-muted-foreground">
        {wardrobe.error?.message}
      </p>
    )
  }
  if (wardrobe.status === 'checking-session' || wardrobe.status === 'loading') {
    return <p className="text-xs italic text-muted-foreground">checking your wardrobe…</p>
  }

  const entry = wardrobe.items.find((item) => item.slug === slug)
  const busy = mutations.pending
  const choose = (status: WardrobeStatus) => {
    if (!entry) mutations.add({ slug, status })
    else if (entry.status !== status) mutations.setStatus({ id: entry.id, status })
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-caption uppercase tracking-[0.26em] text-muted-foreground">
        {entry ? 'in your wardrobe as' : 'add to wardrobe as'}
      </p>
      <div
        role="group"
        aria-label={`Wardrobe status for ${name}`}
        className="flex flex-wrap justify-center gap-4"
      >
        {WARDROBE_STATUSES.map((status) => (
          <QuietLink
            key={status}
            pressed={entry ? entry.status === status : undefined}
            disabled={busy}
            onClick={() => choose(status)}
            className={cn(entry?.status !== status && 'text-muted-foreground')}
          >
            {status}
          </QuietLink>
        ))}
        {entry && (
          <QuietLink disabled={busy} onClick={() => mutations.remove(entry.id)}>
            remove
          </QuietLink>
        )}
      </div>
      {mutations.error && (
        <p role="alert" className="text-xs italic text-muted-foreground">
          {mutations.error.message}
        </p>
      )}
    </div>
  )
}
