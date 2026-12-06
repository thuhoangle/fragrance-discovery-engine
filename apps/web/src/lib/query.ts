import { QueryClient } from '@tanstack/react-query'

/**
 * TanStack Query infrastructure for the web app.
 *
 * Slice ① ships the wiring only — there is no real data source yet (Hono API
 * and Supabase arrive in slices ② / ③). Any query currently served by this
 * client reads local stub data (see `lib/stub-data.ts`) that is clearly
 * marked and must be deleted once the API lands.
 */
export const QUERY_STALE_TIME_MS = 30_000

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  })
}

/** Singleton used by the router shell (`routes/__root.tsx`). */
export const queryClient = createQueryClient()