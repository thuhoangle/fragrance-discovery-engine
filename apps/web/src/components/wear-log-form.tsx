import { useState, type ReactNode } from 'react'
import { QuietLink } from '@/components/quiet-link'
import { cn } from '@/lib/utils'
import {
  LONGEVITY_MAX_HOURS,
  NOTES_MAX,
  OCCASIONS,
  SCALE,
  SEASONS,
  seasonForDate,
  SPRAYS_MAX,
  toWearPayload,
  type WearDraft,
  type WearPayload,
} from '@/lib/wear-log-draft'

const CHIP = cn(
  'min-h-11 min-w-11 rounded-md border px-3 text-label uppercase tracking-[0.18em]',
  'transition-colors disabled:opacity-50',
)

function Chip({
  selected,
  onClick,
  disabled,
  label,
  children,
}: {
  selected: boolean
  onClick: () => void
  disabled: boolean
  label?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        CHIP,
        selected
          ? 'border-ink bg-ink text-background'
          : 'border-border text-muted-foreground hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-caption uppercase tracking-[0.26em] text-muted-foreground">
        {label}
        {hint && <span className="ms-2 normal-case tracking-normal italic">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  )
}

/** Tapping the selected chip again clears an optional choice. */
function ChipRow<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
  labelFor,
}: {
  options: readonly T[]
  value: T | null
  onChange: (value: T | null) => void
  disabled: boolean
  labelFor?: (option: T) => string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Chip
          key={option}
          selected={value === option}
          disabled={disabled}
          label={labelFor?.(option)}
          onClick={() => onChange(value === option ? null : option)}
        >
          {option}
        </Chip>
      ))}
    </div>
  )
}

function SprayStepper({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (value: number | null) => void
  disabled: boolean
}) {
  const count = value ?? 0
  return (
    <div className="flex items-center gap-3">
      <Chip
        selected={false}
        disabled={disabled || value === null}
        label="one spray fewer"
        onClick={() => onChange(count <= 1 ? null : count - 1)}
      >
        −
      </Chip>
      <output aria-live="polite" className="min-w-16 text-center font-display text-2xl">
        {value === null ? '–' : value}
      </output>
      <Chip
        selected={false}
        disabled={disabled || count >= SPRAYS_MAX}
        label="one spray more"
        onClick={() => onChange(count + 1)}
      >
        +
      </Chip>
    </div>
  )
}

interface WearLogFormProps {
  initial: WearDraft
  /** New logs re-derive the season from the date until the user picks one. */
  isNew: boolean
  busy: boolean
  submitLabel: string
  onSave: (payload: WearPayload) => void
  onCancel: () => void
}

export function WearLogForm({
  initial,
  isNew,
  busy,
  submitLabel,
  onSave,
  onCancel,
}: WearLogFormProps) {
  const [draft, setDraft] = useState(initial)
  const [seasonPicked, setSeasonPicked] = useState(!isNew)
  const [invalid, setInvalid] = useState<string | null>(null)
  const set = (patch: Partial<WearDraft>) => setDraft((d) => ({ ...d, ...patch }))

  const changeDate = (wornAt: string) => {
    const date = new Date(wornAt)
    const autoSeason = !seasonPicked && !Number.isNaN(date.getTime())
    set(autoSeason ? { wornAt, season: seasonForDate(date) } : { wornAt })
  }

  const submit = () => {
    const result = toWearPayload(draft)
    setInvalid(result.ok ? null : result.error)
    if (result.ok) onSave(result.payload)
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <label className="flex flex-col gap-2 text-caption uppercase tracking-[0.26em] text-muted-foreground">
        worn
        <input
          type="datetime-local"
          value={draft.wornAt}
          disabled={busy}
          required
          onChange={(e) => changeDate(e.target.value)}
          className="min-h-11 rounded-md border border-border bg-transparent px-3 text-base text-ink normal-case tracking-normal"
        />
      </label>
      <Field label="occasion">
        <ChipRow
          options={OCCASIONS}
          value={draft.occasion}
          disabled={busy}
          onChange={(occasion) => set({ occasion })}
        />
      </Field>
      <Field label="season">
        <ChipRow
          options={SEASONS}
          value={draft.season}
          disabled={busy}
          onChange={(season) => {
            setSeasonPicked(true)
            set({ season })
          }}
        />
      </Field>
      <Field label="sprays">
        <SprayStepper value={draft.sprays} disabled={busy} onChange={(sprays) => set({ sprays })} />
      </Field>
      <Field label="projection" hint="1 close to skin · 5 fills the room">
        <ChipRow
          options={SCALE}
          value={draft.projection}
          disabled={busy}
          labelFor={(n) => `projection ${n} of 5`}
          onChange={(projection) => set({ projection })}
        />
      </Field>
      <label className="flex flex-col gap-2 text-caption uppercase tracking-[0.26em] text-muted-foreground">
        lasted (hours)
        <input
          type="number"
          inputMode="decimal"
          min={0}
          max={LONGEVITY_MAX_HOURS}
          step={0.5}
          value={draft.longevityHours}
          disabled={busy}
          onChange={(e) => set({ longevityHours: e.target.value })}
          className="min-h-11 w-32 rounded-md border border-border bg-transparent px-3 text-base text-ink"
        />
      </label>
      <Field label="this wear" hint="1–5, how it wore today. your verdict above is separate.">
        <ChipRow
          options={SCALE}
          value={draft.rating}
          disabled={busy}
          labelFor={(n) => `this wear ${n} of 5`}
          onChange={(rating) => set({ rating })}
        />
      </Field>
      <label className="flex flex-col gap-2 text-caption uppercase tracking-[0.26em] text-muted-foreground">
        note
        <textarea
          rows={2}
          maxLength={NOTES_MAX}
          value={draft.notes}
          disabled={busy}
          onChange={(e) => set({ notes: e.target.value })}
          className="rounded-md border border-border bg-transparent px-3 py-2 text-base text-ink normal-case tracking-normal"
        />
      </label>
      {invalid && (
        <p role="alert" className="text-xs italic text-muted-foreground">
          {invalid}
        </p>
      )}
      <div className="flex items-center gap-6">
        <button
          type="submit"
          disabled={busy}
          className={cn(CHIP, 'border-ink bg-ink px-6 text-background')}
        >
          {busy ? 'saving…' : submitLabel}
        </button>
        <QuietLink disabled={busy} onClick={onCancel}>
          cancel
        </QuietLink>
      </div>
    </form>
  )
}
