import { createFileRoute } from '@tanstack/react-router'
import { MAX_QUERY_LENGTH } from '@/lib/search'
import { SearchScreen } from '@/screens/search'

export interface SearchParams {
  q?: string
  family?: string
}

// The router JSON-parses search values, so a pasted `?q=212` arrives as the number 212.
export function textParam(value: unknown): string | undefined {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
  return text === '' ? undefined : text.slice(0, MAX_QUERY_LENGTH)
}

export const Route = createFileRoute('/search')({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    q: textParam(search['q']),
    family: textParam(search['family']),
  }),
  component: SearchPage,
})

function SearchPage() {
  const { q, family } = Route.useSearch()
  return <SearchScreen q={q ?? ''} family={family} />
}
