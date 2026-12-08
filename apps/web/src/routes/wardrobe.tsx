import { createFileRoute, Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { SignInCard } from '@/components/sign-in-card'
import type { ListStatus } from '@/lib/perfume-list'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { cn } from '@/lib/utils'
import {
  useWardrobe,
  useWardrobeMutations,
  WARDROBE_STATUSES,
  type WardrobeItem,
  type WardrobeStatus,
} from '@/lib/wardrobe'

export const Route = createFileRoute('/wardrobe')({
  component: WardrobePage,
})

function WardrobePage() {
  const wardrobe = useWardrobe()
  const mutations = useWardrobeMutations()

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        02 — wardrobe
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">Wardrobe</h1>

      {wardrobe.status === 'ready' ? (
        <>
          <p className="mt-6 text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            {wardrobe.items.length} {wardrobe.items.length === 1 ? 'perfume' : 'perfumes'}
          </p>
          {mutations.error && (
            <p role="alert" className="mt-3 text-xs italic text-muted-foreground">
              {mutations.error.message}
            </p>
          )}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {wardrobe.items.map((item) => (
              <WardrobeCard
                key={item.id}
                item={item}
                disabled={mutations.pending}
                onStatus={(status) => mutations.setStatus({ id: item.id, status })}
                onRemove={() => mutations.remove(item.id)}
              />
            ))}
          </div>
        </>
      ) : (
        <WardrobeState status={wardrobe.status} error={wardrobe.error} />
      )}
    </div>
  )
}

function WardrobeCard({
  item,
  disabled,
  onStatus,
  onRemove,
}: {
  item: WardrobeItem
  disabled: boolean
  onStatus: (status: WardrobeStatus) => void
  onRemove: () => void
}) {
  const selectId = `wardrobe-status-${item.id}`
  return (
    <Card>
      <div className="flex items-start justify-between gap-4 p-6">
        <div className="min-w-0">
          <p
            className={cn(
              'flex items-center gap-2 text-[10px] tracking-[0.26em]',
              'text-muted-foreground uppercase',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'size-2 shrink-0 rounded-full',
                item.family ? FAMILY_PIGMENT_BG[item.family] : 'border border-border',
              )}
            />
            {item.brand}
          </p>
          <h3 className="font-display mt-1 text-2xl font-medium tracking-tight">
            <Link
              to="/perfume/$slug"
              params={{ slug: item.slug }}
              className={cn(
                'underline decoration-border underline-offset-4 transition-colors',
                'hover:text-stone',
              )}
            >
              {item.name}
            </Link>
          </h3>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <label htmlFor={selectId} className="sr-only">
            Status of {item.name}
          </label>
          <select
            id={selectId}
            value={item.status}
            disabled={disabled}
            onChange={(e) => onStatus(e.target.value as WardrobeStatus)}
            className="rounded-md border border-border bg-transparent px-2 py-1 text-xs"
          >
            {WARDROBE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            aria-label={`Remove ${item.name} from wardrobe`}
            className={cn(
              'text-[10px] tracking-[0.26em] text-muted-foreground uppercase underline',
              'underline-offset-4 hover:text-foreground disabled:opacity-50',
            )}
          >
            remove
          </button>
        </div>
      </div>
    </Card>
  )
}

const STATE_COPY: Record<Exclude<ListStatus, 'ready'>, { title: string; body: string }> = {
  'checking-session': { title: 'opening…', body: '' },
  loading: { title: 'opening…', body: '' },
  'signed-out': { title: 'sign in to see your wardrobe', body: '' },
  error: { title: 'wardrobe unavailable', body: '' },
  empty: {
    title: 'nothing here yet',
    body: 'open any perfume and choose “add to wardrobe”.',
  },
}

function WardrobeState({ status, error }: { status: ListStatus; error: Error | null }) {
  if (status === 'ready') return null
  const copy = STATE_COPY[status]
  const body = status === 'error' ? String(error) : copy.body
  return (
    <div className="mt-8 max-w-[60ch]" role={status === 'error' ? 'alert' : undefined}>
      <p className="font-display text-2xl font-medium">{copy.title}</p>
      {body && <p className="mt-3 text-xs italic text-muted-foreground">{body}</p>}
      {status === 'signed-out' && (
        <div className="mt-6 max-w-[300px]">
          <SignInCard />
        </div>
      )}
      {status === 'empty' && (
        <p className="mt-4 text-xs">
          <Link to="/" className="underline underline-offset-4">
            explore perfumes →
          </Link>
        </p>
      )}
    </div>
  )
}
