import { createFileRoute } from '@tanstack/react-router'
import { SystemTile } from '@/screens/system-tile'

export const Route = createFileRoute('/system')({
  component: SystemPage,
})

function SystemPage() {
  return (
    <>
      <h1 className="sr-only">System — the design token tile</h1>
      <SystemTile />
    </>
  )
}
