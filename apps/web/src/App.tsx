import { useState } from 'react'
import { cn } from '@/lib/utils'
import { OnboardingScreen } from '@/screens/onboarding'
import { ExploreScreen } from '@/screens/explore'
import { DetailScreen } from '@/screens/detail'
import { MapScreen } from '@/screens/map'
import { SystemTile } from '@/screens/system-tile'

type Screen = 'onboarding' | 'explore' | 'detail' | 'map' | 'system'

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'explore', label: 'Explore' },
  { id: 'detail', label: 'Perfume' },
  { id: 'map', label: 'Scent map' },
  { id: 'system', label: 'System' },
]

export default function App() {
  const [screen, setScreen] = useState<Screen>('onboarding')

  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <header className="border-b border-border py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center border border-silver font-mark text-2xl">
              F
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.32em]">
                Fragrance&nbsp;Discovery
              </p>
              <p className="mt-0.5 text-[9px] uppercase tracking-[0.22em] text-muted-foreground">
                m0 slice — the screens are the style tile
              </p>
            </div>
          </div>
          <nav aria-label="Screens" className="flex flex-wrap gap-5">
            {SCREENS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                aria-current={screen === item.id ? 'page' : undefined}
                className={cn(
                  'text-[9.5px] uppercase tracking-[0.24em]',
                  screen === item.id
                    ? 'font-medium text-ink underline decoration-ink/50 underline-offset-4'
                    : 'text-muted-foreground hover:text-ink',
                )}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main>
        {screen === 'onboarding' && <OnboardingScreen onFinish={() => setScreen('map')} />}
        {screen === 'explore' && <ExploreScreen onOpenPerfume={() => setScreen('detail')} />}
        {screen === 'detail' && <DetailScreen />}
        {screen === 'map' && <MapScreen />}
        {screen === 'system' && <SystemTile />}
      </main>
    </div>
  )
}