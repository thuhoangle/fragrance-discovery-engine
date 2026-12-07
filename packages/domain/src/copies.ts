import { normalizeNote } from './normalize'

export interface CatalogEntry {
  slug: string
  name: string
  house: string | null
  notes: { name: string; position: string }[]
}

function tokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

/**
 * Scento answers a flanker or mis-linked slug (khamrah-dukhan-lattafa) with the
 * parent's portrait, so the copy carries the parent's name, house and notes.
 * Identity is that whole portrait; concentration is left out on purpose.
 */
function portraitKey(entry: CatalogEntry): string {
  const notes = entry.notes.map((n) => `${n.position}:${normalizeNote(n.name)}`).sort()
  return [tokens(entry.house ?? '').join(' '), tokens(entry.name).join(' '), ...notes].join('|')
}

/** Choose the slug that names the portrait; the rest of the group are copies. */
export function pickCanonical(group: CatalogEntry[]): CatalogEntry {
  const strayTokens = (entry: CatalogEntry): number => {
    const known = new Set([...tokens(entry.name), ...tokens(entry.house ?? '')])
    return tokens(entry.slug).filter((t) => !known.has(t)).length
  }
  const [best] = [...group].sort(
    (a, b) => strayTokens(a) - strayTokens(b) || a.slug.localeCompare(b.slug),
  )
  if (!best) throw new Error('pickCanonical needs a non-empty group')
  return best
}

/**
 * Slugs whose data is a copy of another slug's portrait, mapped to the slug
 * they copy. Entries with no notes are never grouped.
 */
export function findCopies(entries: CatalogEntry[]): Map<string, string> {
  const groups = new Map<string, CatalogEntry[]>()
  for (const entry of entries) {
    if (entry.notes.length === 0) continue
    const key = portraitKey(entry)
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }
  const mergedInto = new Map<string, string>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const canonical = pickCanonical(group)
    for (const entry of group) {
      if (entry.slug !== canonical.slug) mergedInto.set(entry.slug, canonical.slug)
    }
  }
  return mergedInto
}
