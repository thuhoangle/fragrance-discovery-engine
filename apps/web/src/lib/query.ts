import { QueryClient } from '@tanstack/react-query'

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