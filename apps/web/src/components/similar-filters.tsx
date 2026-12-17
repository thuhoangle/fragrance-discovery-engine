import { useId, useState } from 'react'
import {
  MAX_FILTER_LENGTH,
  type FacetCount,
  type FilterUpdate,
  type PerfumeFilter,
} from '@fde/domain'
import { QuietLink } from '@/components/quiet-link'
import { useFacets } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { familyLabel, filterChips, setFilterField, type FilterKey } from '@/lib/similar-filter'

const FIELD = 'flex flex-col gap-1 text-[9px] uppercase tracking-[0.2em] text-muted-foreground'
const CONTROL =
  'h-8 min-w-0 border border-border bg-transparent px-2 text-base normal-case tracking-normal text-ink pointer-fine:text-xs'

interface SimilarFiltersProps {
  filter: PerfumeFilter
  onChange: (update: FilterUpdate) => void
}

function FacetSelect({
  label,
  value,
  options,
  format = (v) => v,
  onChange,
}: {
  label: string
  value: string | undefined
  options: FacetCount[]
  format?: (value: string) => string
  onChange: (value: string) => void
}) {
  return (
    <label className={FIELD}>
      {label}
      <select className={CONTROL} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">any</option>
        {/* A URL value the corpus no longer holds stays selectable, so the control is truthful. */}
        {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {format(o.value)} ({o.count})
          </option>
        ))}
      </select>
    </label>
  )
}

/** Narrow the Similar list by family, accord, note or concentration; similarity reranks it. */
export function SimilarFilters({ filter, onChange }: SimilarFiltersProps) {
  const { session } = useSession()
  const chips = filterChips(filter)
  const [open, setOpen] = useState(chips.length > 0)
  const facets = useFacets(session?.user.id ?? null, open)
  const [noteDraft, setNoteDraft] = useState(filter.note ?? '')
  const noteListId = useId()
  const set = (key: FilterKey, value: string) =>
    onChange((current) => setFilterField(current, key, value))
  const commitNote = () => {
    if (noteDraft.trim() !== (filter.note ?? '')) set('note', noteDraft)
  }

  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-2">
        <QuietLink onClick={() => setOpen((v) => !v)} expanded={open}>
          filter →
        </QuietLink>
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => {
              if (chip.key === 'note') setNoteDraft('')
              set(chip.key, '')
            }}
            aria-label={`remove ${chip.label}`}
            className="border border-border px-2 py-0.5 text-[8.5px] uppercase tracking-[0.16em] hover:border-ink"
          >
            {chip.label} ×
          </button>
        ))}
        {chips.length > 1 && (
          <QuietLink
            onClick={() => {
              setNoteDraft('')
              onChange(() => ({}))
            }}
          >
            clear
          </QuietLink>
        )}
      </div>
      {open && (
        <form
          aria-label="Filter similar perfumes"
          className="mt-3 grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            commitNote()
          }}
        >
          {facets.isError && (
            <p role="alert" className="col-span-2 text-xs italic text-muted-foreground">
              filter options unavailable: {facets.error.message}
            </p>
          )}
          <FacetSelect
            label="family"
            value={filter.family}
            options={facets.data?.families ?? []}
            format={familyLabel}
            onChange={(v) => set('family', v)}
          />
          <FacetSelect
            label="concentration"
            value={filter.concentration}
            options={facets.data?.concentrations ?? []}
            onChange={(v) => set('concentration', v)}
          />
          <FacetSelect
            label="accord"
            value={filter.accord}
            options={facets.data?.accords ?? []}
            onChange={(v) => set('accord', v)}
          />
          <label className={FIELD}>
            note
            <input
              className={CONTROL}
              list={noteListId}
              value={noteDraft}
              placeholder="e.g. vanilla"
              maxLength={MAX_FILTER_LENGTH}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={commitNote}
              enterKeyHint="search"
            />
            <datalist id={noteListId}>
              {(facets.data?.notes ?? []).map((n) => (
                <option key={n.value} value={n.value} />
              ))}
            </datalist>
          </label>
        </form>
      )}
    </div>
  )
}
