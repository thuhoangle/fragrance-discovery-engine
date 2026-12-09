/**
 * The signed-in user's wear logs, read and written straight from the browser
 * through supabase-js. RLS on `wear_logs` limits every query to the caller's
 * own rows and the DB stamps `user_id`, so the client never sends it.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/lib/auth'
import { listStatus } from '@/lib/perfume-list'
import { fragranceIdForSlug, requireSupabase } from '@/lib/supabase'
import {
  summarizeWears,
  toWearLogs,
  type WearLog,
  type WearPayload,
  type WearRow,
} from '@/lib/wear-log-draft'

const LOG_COLUMNS = 'id,worn_at,season,occasion,sprays,longevity_hours,projection,rating,notes'

async function fetchWearLogs(slug: string): Promise<WearLog[]> {
  const { data, error } = await requireSupabase()
    .from('wear_logs')
    .select(`${LOG_COLUMNS},fragrances!inner(slug)`)
    .eq('fragrances.slug', slug)
    .order('worn_at', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw new Error(`loading wear logs failed: ${error.message}`)
  return toWearLogs(data)
}

/** PostgREST answers at most `max_rows` (1000) rows per request, so read in pages. */
export const WEAR_PAGE_SIZE = 1000

/** Every wear the user logged, slim: the wardrobe counts and the profile's insights share it. */
async function fetchAllWears(): Promise<WearRow[]> {
  const rows: WearRow[] = []
  for (let from = 0; ; from += WEAR_PAGE_SIZE) {
    const { data, error } = await requireSupabase()
      .from('wear_logs')
      .select('worn_at,season,occasion,fragrances(slug)')
      .order('id')
      .range(from, from + WEAR_PAGE_SIZE - 1)
    if (error) throw new Error(`loading wear counts failed: ${error.message}`)
    rows.push(...data)
    if (data.length < WEAR_PAGE_SIZE) return rows
  }
}

async function addWearLog(input: { slug: string; payload: WearPayload }): Promise<void> {
  const fragranceId = await fragranceIdForSlug(input.slug)
  const { error } = await requireSupabase()
    .from('wear_logs')
    .insert({ ...input.payload, fragrance_id: fragranceId })
  if (error) throw new Error(`logging the wear failed: ${error.message}`)
}

// RLS turns "not yours" or a missing policy into "0 rows", not an error.
async function updateWearLog(input: { id: string; payload: WearPayload }): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('wear_logs')
    .update(input.payload)
    .eq('id', input.id)
    .select('id')
  if (error) throw new Error(`saving the wear failed: ${error.message}`)
  if (data.length === 0) throw new Error('saving the wear failed: no log was changed')
}

async function deleteWearLog(id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('wear_logs')
    .delete()
    .eq('id', id)
    .select('id')
  if (error) throw new Error(`deleting the wear failed: ${error.message}`)
  if (data.length === 0) throw new Error('deleting the wear failed: no log was removed')
}

const WEAR_LOGS_KEY = ['wear-logs'] as const
const WEAR_SUMMARY_KEY = ['wear-summary'] as const

/** The user's logs for one perfume, newest wear first. */
export function useWearLogs(slug: string) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: [...WEAR_LOGS_KEY, userId, slug],
    queryFn: () => fetchWearLogs(slug),
    enabled: userId !== null,
    retry: false,
  })
  const logs = query.data ?? []
  const status = listStatus({
    authLoading: loading,
    signedIn: userId !== null,
    isPending: query.isPending,
    isError: query.isError,
    count: logs.length,
  })
  return { status, logs, error: query.error }
}

/** All of the user's wears in one query; each caller shapes them with `select`. */
export function useAllWears<T>(select: (rows: WearRow[]) => T) {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const query = useQuery({
    queryKey: [...WEAR_SUMMARY_KEY, userId],
    queryFn: fetchAllWears,
    enabled: userId !== null,
    retry: false,
    select,
  })
  return { query, authLoading: loading, signedIn: userId !== null }
}

/** Wear count and last wear per slug for the wardrobe list. */
export function useWearSummary() {
  const { query } = useAllWears(summarizeWears)
  // null until loaded, so a failed count reads as unknown rather than "not worn".
  return { bySlug: query.data ?? null }
}

const asError = (err: unknown) => (err instanceof Error ? err : new Error(String(err)))

/**
 * Add, edit and delete share one pending flag. Each call resolves with its own
 * error (or null) so the form knows whether to close.
 */
export function useWearLogMutations(slug: string) {
  const queryClient = useQueryClient()
  // A failed write changed nothing, and a refetch that also fails would unmount the open form.
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: WEAR_LOGS_KEY }),
      queryClient.invalidateQueries({ queryKey: WEAR_SUMMARY_KEY }),
    ])
  const add = useMutation({ mutationFn: addWearLog, onSuccess })
  const update = useMutation({ mutationFn: updateWearLog, onSuccess })
  const remove = useMutation({ mutationFn: deleteWearLog, onSuccess })
  const mutations = [add, update, remove]
  const settle = (promise: Promise<void>): Promise<Error | null> =>
    promise.then(() => null, asError)
  const reset = () => mutations.forEach((m) => m.reset())
  const run = <T>(mutation: { mutateAsync: (input: T) => Promise<void> }, input: T) => {
    reset()
    return settle(mutation.mutateAsync(input))
  }
  return {
    add: (payload: WearPayload) => run(add, { slug, payload }),
    update: (id: string, payload: WearPayload) => run(update, { id, payload }),
    remove: (id: string) => run(remove, id),
    reset,
    pending: mutations.some((m) => m.isPending),
    error: mutations.find((m) => m.isError)?.error ?? null,
  }
}
