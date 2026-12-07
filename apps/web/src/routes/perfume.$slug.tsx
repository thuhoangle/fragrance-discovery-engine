import { createFileRoute } from '@tanstack/react-router'
import { DetailScreen } from '@/screens/detail'

export const Route = createFileRoute('/perfume/$slug')({
  component: PerfumeDetailPage,
})

function PerfumeDetailPage() {
  const { slug } = Route.useParams()
  // key: a new slug starts a fresh screen instead of carrying the last perfume's toggles.
  return <DetailScreen key={slug} slug={slug} />
}
