import { createLazyFileRoute } from '@tanstack/react-router'
import { CompareScreen } from '@/screens/compare'

// Lazy: the compare screen and the d3-scale picker load only when /compare is opened.
export const Route = createLazyFileRoute('/compare')({
  component: ComparePage,
})

function ComparePage() {
  const { a, b } = Route.useSearch()
  return <CompareScreen a={a} b={b} />
}
