import { createFileRoute } from '@tanstack/react-router'
import { SearchScreen } from '@/screens/search'

export interface SearchParams {
  q?: string
  family?: string
}

const textParam = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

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
