import { createFileRoute } from '@tanstack/react-router'
import { MapScreen } from '@/screens/map'

export const Route = createFileRoute('/map')({
  component: MapPage,
})

function MapPage() {
  return <MapScreen />
}
