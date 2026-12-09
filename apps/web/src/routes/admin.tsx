import { createFileRoute } from '@tanstack/react-router'
import { AdminScreen } from '@/screens/admin'

export const Route = createFileRoute('/admin')({
  component: AdminScreen,
})
