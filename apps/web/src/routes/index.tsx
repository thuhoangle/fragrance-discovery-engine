import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ExploreScreen } from '@/screens/explore'

export const Route = createFileRoute('/')({
  component: ExplorePage,
})

function ExplorePage() {
  const navigate = useNavigate()
  return <ExploreScreen onOpenPerfume={() => navigate({ to: '/perfume/$slug', params: { slug: 'aventus-creed' } })} />
}
