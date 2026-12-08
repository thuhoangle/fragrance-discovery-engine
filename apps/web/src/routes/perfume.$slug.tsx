import { createFileRoute } from '@tanstack/react-router'
import { FILTER_KEYS, MAX_FILTER_LENGTH, type PerfumeFilter } from '@fde/domain'
import { DetailScreen } from '@/screens/detail'

/**
 * Similar-panel filters live in the URL, so a filtered view can be shared or reloaded.
 * A value the API would reject (blank, too long) is dropped here instead of failing there.
 */
function validateFilter(search: Record<string, unknown>): PerfumeFilter {
  const filter: PerfumeFilter = {}
  for (const key of FILTER_KEYS) {
    const value = search[key]
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (trimmed !== '' && trimmed.length <= MAX_FILTER_LENGTH) filter[key] = trimmed
  }
  return filter
}

export const Route = createFileRoute('/perfume/$slug')({
  validateSearch: validateFilter,
  component: PerfumeDetailPage,
})

function PerfumeDetailPage() {
  const { slug } = Route.useParams()
  // The route's search is merged over the root's raw search, so a key validateFilter
  // dropped can come back from there: validate again to keep only accepted values.
  const filter = validateFilter(Route.useSearch())
  const navigate = Route.useNavigate()
  // key: a new slug starts a fresh screen instead of carrying the last perfume's toggles.
  return (
    <DetailScreen
      key={slug}
      slug={slug}
      filter={filter}
      onFilterChange={(update) =>
        void navigate({ search: (prev) => update(validateFilter(prev)), replace: true })
      }
    />
  )
}
