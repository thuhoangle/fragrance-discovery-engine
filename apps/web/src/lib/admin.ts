/**
 * The admin review page's data. The corpus report comes from the Hono API,
 * which answers 403 to anyone but an admin. Submissions are read and decided
 * through supabase-js; RLS lets only an admin (app_metadata.role) see other
 * people's submissions or change a status.
 */
import type { Database } from '@db/database'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, fetchAdminReview, isUnauthorized } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { requireSupabase } from '@/lib/supabase'

export type SubmissionStatus = Database['public']['Enums']['submission_status']

export interface Submission {
  id: string
  name: string
  brand: string | null
  notes: string[]
  accords: string[]
  status: SubmissionStatus
  createdAt: string
}

export type AdminStatus = 'checking-session' | 'signed-out' | 'loading' | 'forbidden' | 'error' | 'ready'

export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403
}

/** The session role only decides whether the nav shows the link; the API and RLS decide access. */
export function sessionIsAdmin(appMetadata: Record<string, unknown> | undefined): boolean {
  return appMetadata?.['role'] === 'admin'
}

/** One state for the whole page. The report's answer decides admin or not. */
export function adminStatus(input: {
  authLoading: boolean
  signedIn: boolean
  report: { isPending: boolean; error: unknown }
  submissions: { isPending: boolean; error: unknown }
}): AdminStatus {
  if (input.authLoading) return 'checking-session'
  if (!input.signedIn) return 'signed-out'
  if (isForbidden(input.report.error)) return 'forbidden'
  if (input.report.error || input.submissions.error) return 'error'
  if (input.report.isPending || input.submissions.isPending) return 'loading'
  return 'ready'
}

/** Waiting first, then decided; newest first within each group. */
export function splitSubmissions(rows: Submission[]): { waiting: Submission[]; decided: Submission[] } {
  const newestFirst = [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return {
    waiting: newestFirst.filter((row) => row.status === 'pending'),
    decided: newestFirst.filter((row) => row.status !== 'pending'),
  }
}

async function fetchSubmissions(): Promise<Submission[]> {
  const { data, error } = await requireSupabase()
    .from('fragrance_submissions')
    .select('id,name,brand,base_notes,submitted_accords,status,created_at')
    .order('created_at', { ascending: false })
  if (error) throw new Error(`loading submissions failed: ${error.message}`)
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    brand: row.brand,
    notes: row.base_notes,
    accords: row.submitted_accords,
    status: row.status,
    createdAt: row.created_at,
  }))
}

async function setSubmissionStatus(input: { id: string; status: SubmissionStatus }): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('fragrance_submissions')
    .update({ status: input.status })
    .eq('id', input.id)
    .select('id')
  if (error) throw new Error(`changing the submission failed: ${error.message}`)
  // RLS turns a refused update into 0 rows, not an error: say so instead of looking saved.
  if (data.length === 0) throw new Error('the submission was not changed: admin access is needed')
}

const REPORT_KEY = ['admin-review'] as const
const SUBMISSIONS_KEY = ['admin-submissions'] as const

export function useAdminReview() {
  const { session, loading } = useSession()
  const userId = session?.user.id ?? null
  const report = useQuery({
    queryKey: [...REPORT_KEY, userId],
    queryFn: fetchAdminReview,
    enabled: userId !== null,
    retry: (count, error) => !isUnauthorized(error) && !isForbidden(error) && count < 1,
  })
  // Submissions load only once the API has confirmed the admin role.
  const submissions = useQuery({
    queryKey: [...SUBMISSIONS_KEY, userId],
    queryFn: fetchSubmissions,
    enabled: report.isSuccess,
    retry: false,
  })
  const status = adminStatus({
    authLoading: loading,
    signedIn: userId !== null,
    report: { isPending: report.isPending, error: report.error },
    submissions: { isPending: submissions.isPending, error: submissions.error },
  })
  return {
    status,
    report: report.data ?? null,
    submissions: splitSubmissions(submissions.data ?? []),
    error: report.error ?? submissions.error,
  }
}

export function useSubmissionDecision() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: setSubmissionStatus,
    onSettled: () => queryClient.invalidateQueries({ queryKey: SUBMISSIONS_KEY }),
  })
  return {
    decide: (input: { id: string; status: SubmissionStatus }) => {
      mutation.reset()
      mutation.mutate(input)
    },
    /** one decision at a time: `reset` before a second would detach the first */
    busy: mutation.isPending,
    error: mutation.error,
  }
}
