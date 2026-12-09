import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { parseDiscoverSearch, toDiscoverParams, toDiscoverSearch } from '@/lib/discover'
import { DiscoverScreen } from '@/screens/discover'

export const Route = createFileRoute('/discover')({
  validateSearch: parseDiscoverSearch,
  component: DiscoverPage,
})

function DiscoverPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  return (
    <DiscoverScreen
      params={toDiscoverParams(search)}
      onChange={(next) => navigate({ to: '/discover', search: toDiscoverSearch(next) })}
    />
  )
}
