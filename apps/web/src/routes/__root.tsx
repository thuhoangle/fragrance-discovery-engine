import { cn } from '@/lib/utils'
import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { NameSearch } from '@/components/name-search'
import { sessionIsAdmin } from '@/lib/admin'
import { useSession } from '@/lib/auth'
import { queryClient } from '@/lib/query'

const NAV = [
  { to: '/', label: 'Explore' },
  { to: '/onboarding', label: 'Onboarding' },
  { to: '/wardrobe', label: 'Wardrobe' },
  { to: '/profile', label: 'Profile' },
  { to: '/map', label: 'The map' },
  { to: '/system', label: 'System' },
] as const

function BrandMark() {
  return (
    <div className="flex items-center gap-4">
      <div className="grid h-11 w-11 place-items-center border border-silver font-mark text-2xl">
        F
      </div>
      <div>
        <p className="text-[13px] font-medium tracking-[0.24em] uppercase sm:tracking-[0.32em]">
          Fragrance&nbsp;Discovery
        </p>
        <p className="mt-1 text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
          m0 · screens + router
        </p>
      </div>
    </div>
  )
}

function ShellNav() {
  const { session } = useSession()
  const items = sessionIsAdmin(session?.user.app_metadata)
    ? [...NAV, { to: '/admin', label: 'Admin' } as const]
    : NAV
  return (
    <nav className="flex flex-wrap items-center gap-6">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          activeOptions={{ exact: item.to === '/' }}
          activeProps={{ className: 'text-ink' }}
          inactiveProps={{ className: 'text-stone hover:text-ink' }}
          className="text-[11px] font-medium uppercase tracking-[0.24em] transition-colors"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

export const Route = createRootRoute({
  component: RootComponent,
})

function RootComponent() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className={cn(
            'sr-only text-[11px] uppercase tracking-[0.24em]',
            'focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:bg-paper focus:px-3 focus:py-2',
          )}
        >
          skip to content
        </a>
        <header className="border-b border-border">
          <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-6 px-6 py-6 sm:px-10">
            <BrandMark />
            <NameSearch />
            <ShellNav />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-6 outline-none sm:px-10"
        >
          <Outlet />
        </main>
        <footer className="mx-auto w-full max-w-5xl px-6 pb-12 sm:px-10">
          <p className="border-t border-border pt-8 text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            tokens from docs/design-direction.md v0.1 — screens nối router, data đến slice ②
          </p>
        </footer>
      </div>
    </QueryClientProvider>
  )
}