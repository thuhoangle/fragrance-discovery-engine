import { FAMILY_BY_ID, type PigmentFamily } from '@fde/domain'
import { Link } from '@tanstack/react-router'
import { ErrorDetail } from '@/components/error-detail'
import { SignInCard } from '@/components/sign-in-card'
import { useSession } from '@/lib/auth'
import { listStatus, toPerfumeCards, type ListStatus } from '@/lib/perfume-list'
import { FAMILY_PIGMENT_BG } from '@/lib/pigments'
import { PAGE_LIMIT, useNameSearch } from '@/lib/search'
import { cn } from '@/lib/utils'

const familyLabel = (family: string | undefined) =>
  family && Object.hasOwn(FAMILY_BY_ID, family) ? FAMILY_BY_ID[family as PigmentFamily].label : family

function heading(q: string, family: string | undefined): string {
  const label = familyLabel(family)
  if (q && label) return `“${q}” in ${label}`
  if (q) return `“${q}”`
  return label ? `${label} perfumes` : 'Search'
}

export function SearchScreen({ q, family }: { q: string; family?: string | undefined }) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useNameSearch({ q, ...(family && { family }), limit: PAGE_LIMIT }, userId)
  const cards = query.data ? toPerfumeCards(query.data.results) : []
  const hasRequest = q !== '' || !!family
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: hasRequest && (query.isPending || query.isPlaceholderData),
    isError: query.isError,
    // Placeholder rows belong to the previous query; don't show them under the new heading.
    count: query.isPlaceholderData ? 0 : cards.length,
  })
  const total = query.data?.total ?? 0

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        search
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">{heading(q, family)}</h1>
      {status === 'ready' ? (
        <>
          <p className="mt-6 text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            {total > cards.length ? `showing ${cards.length} of ${total}` : `${total} found`}
          </p>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {cards.map((card) => (
              <li key={card.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <i
                  aria-hidden="true"
                  className={cn(
                    'size-3 shrink-0 rounded-full ring-1 ring-ink/35',
                    card.family ? FAMILY_PIGMENT_BG[card.family] : 'bg-transparent',
                  )}
                />
                <Link
                  to="/perfume/$slug"
                  params={{ slug: card.slug }}
                  className="min-w-0 flex-1 font-display text-xl leading-tight hover:underline"
                >
                  {card.name}
                </Link>
                <span
                  className={cn(
                    'basis-full ps-7 text-[10px] uppercase tracking-[0.22em] text-muted-foreground',
                    'sm:basis-auto sm:ps-0 sm:text-end',
                  )}
                >
                  {card.byline}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <SearchState status={hasRequest ? status : 'empty'} error={query.error} hasRequest={hasRequest} />
      )}
    </div>
  )
}

function SearchState(props: { status: ListStatus; error: Error | null; hasRequest: boolean }) {
  const { status, error, hasRequest } = props
  if (status === 'ready') return null
  const title: Record<Exclude<ListStatus, 'ready'>, string> = {
    'checking-session': 'opening…',
    loading: 'searching…',
    'signed-out': 'sign in to search perfumes',
    error: 'search unavailable',
    empty: hasRequest ? 'no perfume matches that' : 'type a name or a brand in the search box',
  }
  return (
    <div className="mt-8 max-w-[60ch]" role={status === 'error' ? 'alert' : undefined}>
      <p className="font-display text-2xl font-medium">{title[status]}</p>
      {status === 'error' && <ErrorDetail error={error} />}
      {status === 'empty' && hasRequest && (
        <p className="mt-3 text-xs italic text-muted-foreground">
          try fewer words, or just the brand.
        </p>
      )}
      {status === 'signed-out' && (
        <div className="mt-6 max-w-[300px]">
          <SignInCard />
        </div>
      )}
    </div>
  )
}
