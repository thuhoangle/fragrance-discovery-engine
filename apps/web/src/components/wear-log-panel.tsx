import { useState } from 'react'
import { QuietLink } from '@/components/quiet-link'
import { WearLogForm } from '@/components/wear-log-form'
import { draftFromLog, newDraft, type WearLog, type WearPayload } from '@/lib/wear-log-draft'
import { useWearLogMutations, useWearLogs } from '@/lib/wear-logs'

type Editing = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; log: WearLog }

const MUTED = 'text-xs italic text-muted-foreground'
const RECENT_WEARS = 5
const EYEBROW = 'text-caption uppercase tracking-[0.26em] text-muted-foreground'

const WORN_FORMAT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function logFacts(log: WearLog): string {
  return [
    log.occasion,
    log.season,
    log.sprays !== null && `${log.sprays} ${log.sprays === 1 ? 'spray' : 'sprays'}`,
    log.projection !== null && `projection ${log.projection}/5`,
    log.longevityHours !== null && `lasted ${log.longevityHours} h`,
    log.rating !== null && `this wear ${log.rating}/5`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Log a wear of this perfume, and list, edit or delete past wears. */
export function WearLogPanel({ slug, name }: { slug: string; name: string }) {
  const wear = useWearLogs(slug)
  const mutations = useWearLogMutations(slug)
  const [editing, setEditing] = useState<Editing>({ kind: 'closed' })

  if (wear.status === 'signed-out') return <p className={MUTED}>sign in to log a wear.</p>
  if (wear.status === 'checking-session' || wear.status === 'loading') {
    return <p className={MUTED}>checking your wear log…</p>
  }
  if (wear.status === 'error') {
    return (
      <p role="alert" className={MUTED}>
        {wear.error?.message}
      </p>
    )
  }

  const save = async (payload: WearPayload) => {
    const error =
      editing.kind === 'edit'
        ? await mutations.update(editing.log.id, payload)
        : await mutations.add(payload)
    if (!error) setEditing({ kind: 'closed' })
  }

  return (
    <section aria-label={`Wear log for ${name}`} className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <p className={EYEBROW}>
          {wear.logs.length === 0
            ? 'wear log'
            : `worn ${wear.logs.length} ${wear.logs.length === 1 ? 'time' : 'times'}`}
        </p>
        {editing.kind === 'closed' && (
          <QuietLink disabled={mutations.pending} onClick={() => setEditing({ kind: 'new' })}>
            log a wear →
          </QuietLink>
        )}
      </div>
      {editing.kind !== 'closed' && (
        <WearLogForm
          key={editing.kind === 'edit' ? editing.log.id : 'new'}
          initial={editing.kind === 'edit' ? draftFromLog(editing.log) : newDraft(new Date(), wear.logs[0])}
          isNew={editing.kind === 'new'}
          busy={mutations.pending}
          submitLabel={editing.kind === 'edit' ? 'save changes' : 'save wear'}
          onSave={(payload) => void save(payload)}
          onCancel={() => {
            mutations.reset()
            setEditing({ kind: 'closed' })
          }}
        />
      )}
      {mutations.error && (
        <p role="alert" className={MUTED}>
          {mutations.error.message}
        </p>
      )}
      {wear.status === 'empty' ? (
        editing.kind === 'closed' && <p className={MUTED}>no wears logged yet.</p>
      ) : (
        <WearHistory
          logs={wear.logs}
          busy={mutations.pending}
          editingId={editing.kind === 'edit' ? editing.log.id : null}
          onEdit={(log) => setEditing({ kind: 'edit', log })}
          onDelete={(id) => void mutations.remove(id)}
        />
      )}
    </section>
  )
}

function WearHistory({
  logs,
  busy,
  editingId,
  onEdit,
  onDelete,
}: {
  logs: WearLog[]
  busy: boolean
  editingId: string | null
  onEdit: (log: WearLog) => void
  onDelete: (id: string) => void
}) {
  const [confirming, setConfirming] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  // The wear being edited stays listed even when it is older than the recent few.
  const shown = showAll
    ? logs
    : logs.filter((log, i) => i < RECENT_WEARS || log.id === editingId)
  return (
    <>
      <ol className="flex flex-col divide-y divide-border border-t border-border">
        {shown.map((log) => (
          <li key={log.id} className="flex flex-col gap-1 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <time dateTime={log.wornAt} className="font-display text-base">
                {WORN_FORMAT.format(new Date(log.wornAt))}
              </time>
              <div className="flex gap-4">
                {confirming === log.id ? (
                  <>
                    <QuietLink disabled={busy} onClick={() => onDelete(log.id)}>
                      confirm delete
                    </QuietLink>
                    <QuietLink disabled={busy} onClick={() => setConfirming(null)}>
                      keep
                    </QuietLink>
                  </>
                ) : (
                  <>
                    <QuietLink
                      disabled={busy || editingId === log.id}
                      onClick={() => onEdit(log)}
                    >
                      edit
                    </QuietLink>
                    <QuietLink
                      disabled={busy || editingId === log.id}
                      onClick={() => setConfirming(log.id)}
                    >
                      delete
                    </QuietLink>
                  </>
                )}
              </div>
            </div>
            {logFacts(log) && <p className="text-xs text-muted-foreground">{logFacts(log)}</p>}
            {log.notes && <p className="font-display text-sm italic">“{log.notes}”</p>}
          </li>
        ))}
      </ol>
      {logs.length > RECENT_WEARS && (
        <QuietLink className="self-start" onClick={() => setShowAll((v) => !v)} expanded={showAll}>
          {showAll ? 'show recent only' : `see all ${logs.length} wears`} →
        </QuietLink>
      )}
    </>
  )
}
