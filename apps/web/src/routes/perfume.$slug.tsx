import { createFileRoute } from '@tanstack/react-router'
import { FILTER_KEYS, type PerfumeFilter } from '@fde/domain'
import { DetailScreen } from '@/screens/detail'

/** Similar-panel filters live in the URL, so a filtered view can be shared or reloaded. */
function validateFilter(search: Record<string, unknown>): PerfumeFilter {
  const filter: PerfumeFilter = {}
  for (const key of FILTER_KEYS) {
    const value = search[key]
    if (typeof value === 'string' && value.trim() !== '') filter[key] = value.trim()
  }
  return filter
}

export const Route = createFileRoute('/perfume/$slug')({
  validateSearch: validateFilter,
  component: PerfumeDetailPage,
})

function PerfumeDetailPage() {
  const { slug } = Route.useParams()
  const filter = Route.useSearch()
  const navigate = Route.useNavigate()
  // key: a new slug starts a fresh screen instead of carrying the last perfume's toggles.
  return (
    <DetailScreen
      key={slug}
      slug={slug}
      filter={filter}
      onFilterChange={(next) => void navigate({ search: next, replace: true })}
    />
  )
}
