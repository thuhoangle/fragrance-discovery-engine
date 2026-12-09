import { Link } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'
import { SignInCard } from '@/components/sign-in-card'
import {
  useAdminReview,
  useSubmissionDecision,
  type AdminStatus,
  type Submission,
  type SubmissionStatus,
} from '@/lib/admin'
import type { CorpusReviewApi, ReviewRowApi } from '@/lib/api'
import { cn } from '@/lib/utils'

export function AdminScreen() {
  const review = useAdminReview()
  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        06 — admin
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">Review</h1>
      {review.status === 'ready' && review.report ? (
        <>
          <SubmissionQueue waiting={review.submissions.waiting} decided={review.submissions.decided} />
          <CorpusQuality report={review.report} />
        </>
      ) : (
        <AdminState status={review.status} error={review.error} />
      )}
    </div>
  )
}

const STATE_COPY: Record<Exclude<AdminStatus, 'ready'>, string> = {
  'checking-session': 'opening…',
  loading: 'opening…',
  'signed-out': 'sign in to review',
  forbidden: 'admins only',
  error: 'review unavailable',
}

function AdminState({ status, error }: { status: AdminStatus; error: Error | null }) {
  if (status === 'ready') return null
  const alert = status === 'error' || status === 'forbidden'
  return (
    <div className="mt-8 max-w-[60ch]" role={alert ? 'alert' : 'status'}>
      <p className="font-display text-2xl font-medium">{STATE_COPY[status]}</p>
      {status === 'forbidden' && (
        <p className="mt-3 text-xs italic text-muted-foreground">
          this account is not an admin. the owner can change roles in Supabase.
        </p>
      )}
      {status === 'error' && (
        <p className="mt-3 text-xs italic text-muted-foreground">{String(error)}</p>
      )}
      {status === 'signed-out' && (
        <div className="mt-6 max-w-[300px]">
          <SignInCard />
        </div>
      )}
    </div>
  )
}

function SectionTitle({ id, children, count }: { id: string; children: string; count: number }) {
  return (
    <h2 id={id} className="mt-14 flex items-baseline gap-3 font-display text-3xl font-medium tracking-tight">
      {children}
      <span className="text-[11px] tracking-[0.22em] text-muted-foreground uppercase">{count}</span>
    </h2>
  )
}

function SubmissionQueue({ waiting, decided }: { waiting: Submission[]; decided: Submission[] }) {
  const decision = useSubmissionDecision()
  return (
    <section aria-labelledby="queue-title">
      <SectionTitle id="queue-title" count={waiting.length}>
        Submissions waiting
      </SectionTitle>
      {decision.error && (
        <p role="alert" className="mt-3 text-xs italic text-muted-foreground">
          {decision.error.message}
        </p>
      )}
      {waiting.length === 0 ? (
        <p className="mt-4 text-xs italic text-muted-foreground">
          no submissions waiting. members' suggestions for missing perfumes land here.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {waiting.map((row) => (
            <SubmissionCard
              key={row.id}
              row={row}
              busy={decision.pendingId === row.id}
              onDecide={(status) => decision.decide({ id: row.id, status })}
            />
          ))}
        </div>
      )}
      {decided.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
            decided · {decided.length}
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {decided.map((row) => (
              <SubmissionCard
                key={row.id}
                row={row}
                busy={decision.pendingId === row.id}
                onDecide={(status) => decision.decide({ id: row.id, status })}
              />
            ))}
          </div>
        </details>
      )}
    </section>
  )
}

const SUBMITTED_FORMAT = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const DECISIONS: { status: SubmissionStatus; label: string }[] = [
  { status: 'approved', label: 'approve' },
  { status: 'merged', label: 'already in corpus' },
  { status: 'rejected', label: 'reject' },
]

function SubmissionCard({
  row,
  busy,
  onDecide,
}: {
  row: Submission
  busy: boolean
  onDecide: (status: SubmissionStatus) => void
}) {
  const actions =
    row.status === 'pending' ? DECISIONS : [{ status: 'pending' as const, label: 'reopen' }]
  return (
    <Card>
      <div className="p-6">
        <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
          {row.brand ?? 'no brand given'} · {SUBMITTED_FORMAT.format(new Date(row.createdAt))}
          {row.status !== 'pending' && ` · ${row.status}`}
        </p>
        <h3 className="font-display mt-1 text-2xl font-medium tracking-tight">{row.name}</h3>
        <p className="mt-2 text-xs text-muted-foreground">
          {row.notes.length > 0 ? `notes: ${row.notes.join(', ')}` : 'no notes given'}
          {row.accords.length > 0 && ` · accords: ${row.accords.join(', ')}`}
        </p>
        <div className="mt-4 flex flex-wrap gap-4">
          {actions.map((action) => (
            <button
              key={action.status}
              type="button"
              disabled={busy}
              onClick={() => onDecide(action.status)}
              aria-label={`${action.label}: ${row.name}`}
              className={cn(
                'text-[10px] tracking-[0.26em] uppercase underline underline-offset-4',
                'text-muted-foreground hover:text-foreground disabled:opacity-50',
              )}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </Card>
  )
}

function CorpusQuality({ report }: { report: CorpusReviewApi }) {
  const { counts } = report
  return (
    <section aria-labelledby="corpus-title">
      <SectionTitle id="corpus-title" count={counts.total}>
        Corpus
      </SectionTitle>
      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {(
          [
            ['active', counts.active],
            ['merged copies', counts.merged],
            ['pending', counts.pending],
            ['test stubs', report.testStubs.length],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="border-t border-border pt-3">
            <dt className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">{label}</dt>
            <dd className="font-display mt-1 text-3xl font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <IssueList
        title="test stubs"
        hint="left by RLS test runs; they count as active perfumes."
        rows={report.testStubs}
      />
      <IssueList
        title="merged copies pointing nowhere"
        hint={`of ${report.merged.total} merged copies, these point at a missing or inactive slug.`}
        rows={report.merged.dangling.map((row) => ({
          ...row,
          extra: row.mergedInto ? `→ ${row.mergedInto}` : 'no target',
        }))}
        linkable={false}
      />
      <IssueList title="no notes" hint="active perfumes the engine can only place by accords." rows={report.noNotes} />
      <IssueList
        title="fewer than 5 notes"
        hint="thin data: similarity applies the completeness penalty."
        rows={report.thinNotes}
      />
      <IssueList title="no concentration" rows={report.noConcentration} />
      <IssueList title="no family" rows={report.noFamily} />
    </section>
  )
}

function IssueList({
  title,
  hint,
  rows,
  linkable = true,
}: {
  title: string
  hint?: string
  rows: (ReviewRowApi & { extra?: string })[]
  linkable?: boolean
}) {
  return (
    <details className="mt-6 border-t border-border pt-4">
      <summary className="flex cursor-pointer items-baseline gap-3">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-[11px] tracking-[0.22em] text-muted-foreground tabular-nums uppercase">
          {rows.length}
        </span>
      </summary>
      {hint && <p className="mt-2 text-xs italic text-muted-foreground">{hint}</p>}
      {rows.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">none</p>
      ) : (
        <ul className="mt-3 grid gap-1 text-xs sm:grid-cols-2">
          {rows.map((row) => (
            <li key={row.slug} className="flex min-w-0 gap-2">
              {linkable ? (
                <Link
                  to="/perfume/$slug"
                  params={{ slug: row.slug }}
                  className="truncate underline decoration-border underline-offset-4 hover:text-stone"
                >
                  {row.name}
                </Link>
              ) : (
                <span className="truncate">{row.name}</span>
              )}
              <span className="shrink-0 text-muted-foreground">
                {[row.brand, `${row.noteCount} notes`, row.extra].filter(Boolean).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}
