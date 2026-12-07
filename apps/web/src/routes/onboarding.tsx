import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { OnboardingScreen } from '@/screens/onboarding'

export const Route = createFileRoute('/onboarding')({
  component: OnboardingPage,
})

function OnboardingPage() {
  const navigate = useNavigate()
  return <OnboardingScreen onFinish={() => navigate({ to: '/map' })} />
}
