import { useId, useState, type KeyboardEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSession } from '@/lib/auth'
import {
  MAX_QUERY_LENGTH,
  moveHighlight,
  SEARCH_DEBOUNCE_MS,
  SUGGEST_LIMIT,
  useDebounced,
  useNameSearch,
} from '@/lib/search'
import { cn } from '@/lib/utils'

/** Header search: suggestions while typing, Enter opens the highlighted perfume or the results page. */
export function NameSearch() {
  const { session, loading } = useSession()
  const navigate = useNavigate()
  const listId = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(-1)
  const q = useDebounced(text, SEARCH_DEBOUNCE_MS)
  const userId = session?.user.id ?? null
  const { data } = useNameSearch({ q, limit: SUGGEST_LIMIT }, userId)
  const results = text.trim() === '' ? [] : (data?.results ?? [])
  const expanded = open && results.length > 0

  // Drawn while the session is still restoring, so a signed-in header never grows a row.
  if (!loading && !userId) return null

  const close = () => {
    setOpen(false)
    setHighlight(-1)
  }
  const openPerfume = (slug: string) => {
    close()
    setText('')
    void navigate({ to: '/perfume/$slug', params: { slug } })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!userId) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setHighlight(moveHighlight(highlight, results.length, event.key))
    } else if (event.key === 'Escape') {
      close()
    } else if (event.key === 'Enter') {
      const picked = results[highlight]
      if (picked) openPerfume(picked.slug)
      else if (text.trim() !== '') {
        close()
        void navigate({ to: '/search', search: { q: text.trim() } })
      }
    }
  }

  return (
    <div className="relative w-full sm:w-64">
      <input
        type="search"
        enterKeyHint="search"
        role="combobox"
        aria-label="Search perfumes by name or brand"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && highlight >= 0 ? `${listId}-${highlight}` : undefined}
        placeholder="search perfumes"
        readOnly={!userId}
        aria-busy={!userId}
        maxLength={MAX_QUERY_LENGTH}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
          setHighlight(-1)
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
        className={cn(
          'w-full border-b border-border bg-transparent py-1.5 text-base outline-none pointer-fine:text-sm',
          'placeholder:text-[11px] placeholder:uppercase placeholder:tracking-[0.24em]',
          'focus-visible:border-ink',
        )}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label="Matching perfumes"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-20 mt-1 border border-border bg-background"
      >
        {results.map((row, i) => (
          <li
            key={row.slug}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === highlight}
            // mousedown, not click: it fires before the input's blur closes the list
            onMouseDown={(event) => {
              event.preventDefault()
              openPerfume(row.slug)
            }}
            className={cn('cursor-pointer px-3 py-2', i === highlight && 'bg-muted')}
          >
            <span className="block font-display text-base leading-tight">{row.name}</span>
            <span className="text-[9px] uppercase tracking-[0.22em] text-muted-foreground">{row.brand}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
