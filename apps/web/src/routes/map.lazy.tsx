import { createLazyFileRoute } from '@tanstack/react-router'
import { MapScreen } from '@/screens/map'

// Lazy: d3 and the map screen load only when /map is opened.
export const Route = createLazyFileRoute('/map')({
  component: MapScreen,
})
