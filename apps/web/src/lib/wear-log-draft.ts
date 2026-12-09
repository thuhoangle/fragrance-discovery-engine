/**
 * Pure wear-log logic: the allowed presets, the form draft, and the mapping to
 * and from `wear_logs` rows. `season` and `occasion` are free text in the
 * table, so the values the app writes are defined here once.
 */

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]

export const OCCASIONS = ['everyday', 'work', 'date', 'evening', 'event', 'home'] as const
export type Occasion = (typeof OCCASIONS)[number]

/** Projection and the per-wear rating share the table's 1–5 check. */
export const SCALE = [1, 2, 3, 4, 5] as const

export const NOTES_MAX = 280
export const SPRAYS_MAX = 30
export const LONGEVITY_MAX_HOURS = 48

export interface WearLogRow {
  id: string
  worn_at: string
  season: string | null
  occasion: string | null
  sprays: number | null
  longevity_hours: number | null
  projection: number | null
  rating: number | null
  notes: string | null
}

export interface WearLog {
  id: string
  wornAt: string
  season: Season | null
  occasion: Occasion | null
  sprays: number | null
  longevityHours: number | null
  projection: number | null
  rating: number | null
  notes: string | null
}

/** What the form edits. `longevityHours` stays the raw input text until save. */
export interface WearDraft {
  wornAt: string
  season: Season | null
  occasion: Occasion | null
  sprays: number | null
  longevityHours: string
  projection: number | null
  rating: number | null
  notes: string
}

/** Every column is present: `null` clears it on edit, where a missing key would keep it. */
export interface WearPayload {
  worn_at: string
  season: Season | null
  occasion: Occasion | null
  sprays: number | null
  longevity_hours: number | null
  projection: number | null
  rating: number | null
  notes: string | null
}

export type PayloadResult = { ok: true; payload: WearPayload } | { ok: false; error: string }

const isSeason = (value: string | null): value is Season =>
  (SEASONS as readonly (string | null)[]).includes(value)
const isOccasion = (value: string | null): value is Occasion =>
  (OCCASIONS as readonly (string | null)[]).includes(value)

/**
 * Meteorological seasons for the northern temperate hemisphere
 * (Mar–May spring, Jun–Aug summer, Sep–Nov autumn, Dec–Feb winter).
 * Only a prefill: the user can pick another chip.
 */
export function seasonForDate(date: Date): Season {
  const month = date.getMonth()
  if (month >= 2 && month <= 4) return 'spring'
  if (month >= 5 && month <= 7) return 'summer'
  if (month >= 8 && month <= 10) return 'autumn'
  return 'winter'
}

const pad = (n: number) => String(n).padStart(2, '0')

/** `YYYY-MM-DDTHH:mm` in local time, the value a `datetime-local` input expects. */
export function toLocalInputValue(date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function toWearLogs(rows: WearLogRow[]): WearLog[] {
  return rows.map((row) => ({
    id: row.id,
    wornAt: row.worn_at,
    season: isSeason(row.season) ? row.season : null,
    occasion: isOccasion(row.occasion) ? row.occasion : null,
    sprays: row.sprays,
    longevityHours: row.longevity_hours,
    projection: row.projection,
    rating: row.rating,
    notes: row.notes,
  }))
}

/** A new log worn now; a repeat wear keeps the last log's sprays and occasion. */
export function newDraft(now: Date, last: WearLog | undefined): WearDraft {
  return {
    wornAt: toLocalInputValue(now),
    season: seasonForDate(now),
    occasion: last?.occasion ?? null,
    sprays: last?.sprays ?? null,
    longevityHours: '',
    projection: null,
    rating: null,
    notes: '',
  }
}

export function draftFromLog(log: WearLog): WearDraft {
  return {
    wornAt: toLocalInputValue(new Date(log.wornAt)),
    season: log.season,
    occasion: log.occasion,
    sprays: log.sprays,
    longevityHours: log.longevityHours === null ? '' : String(log.longevityHours),
    projection: log.projection,
    rating: log.rating,
    notes: log.notes ?? '',
  }
}

const onScale = (value: number | null) =>
  value === null || (Number.isInteger(value) && value >= 1 && value <= 5)

function parseLongevity(raw: string): number | null | 'invalid' {
  const text = raw.trim()
  if (text === '') return null
  const hours = Number(text)
  if (!Number.isFinite(hours) || hours < 0 || hours > LONGEVITY_MAX_HOURS) return 'invalid'
  return hours
}

/** Checks the table's ranges, plus the form's own caps on sprays, hours and note length. */
export function toWearPayload(draft: WearDraft): PayloadResult {
  const wornAt = new Date(draft.wornAt)
  if (Number.isNaN(wornAt.getTime())) return { ok: false, error: 'pick when you wore it' }
  const sprays = draft.sprays
  if (sprays !== null && (!Number.isInteger(sprays) || sprays < 0 || sprays > SPRAYS_MAX)) {
    return { ok: false, error: `sprays must be a whole number from 0 to ${SPRAYS_MAX}` }
  }
  const longevity = parseLongevity(draft.longevityHours)
  if (longevity === 'invalid') {
    return { ok: false, error: `longevity must be 0 to ${LONGEVITY_MAX_HOURS} hours` }
  }
  if (!onScale(draft.projection)) return { ok: false, error: 'projection must be 1 to 5' }
  if (!onScale(draft.rating)) return { ok: false, error: 'this wear must be rated 1 to 5' }
  const notes = draft.notes.trim()
  if (notes.length > NOTES_MAX) return { ok: false, error: `keep the note under ${NOTES_MAX}` }
  return {
    ok: true,
    payload: {
      worn_at: wornAt.toISOString(),
      season: draft.season,
      occasion: draft.occasion,
      sprays,
      longevity_hours: longevity,
      projection: draft.projection,
      rating: draft.rating,
      notes: notes === '' ? null : notes,
    },
  }
}

/** One wear as the slim all-wears query returns it. */
export interface WearRow {
  worn_at: string
  season: string | null
  occasion: string | null
  fragrances: { slug: string } | null
}

export interface WearSummary {
  count: number
  lastWornAt: string
}

/** Wear count and latest wear per perfume slug, from one query of the user's logs. */
export function summarizeWears(
  rows: Pick<WearRow, 'worn_at' | 'fragrances'>[],
): Map<string, WearSummary> {
  const bySlug = new Map<string, WearSummary>()
  for (const row of rows) {
    const slug = row.fragrances?.slug
    if (!slug) continue
    const seen = bySlug.get(slug)
    if (!seen) bySlug.set(slug, { count: 1, lastWornAt: row.worn_at })
    else {
      seen.count += 1
      if (Date.parse(row.worn_at) > Date.parse(seen.lastWornAt)) seen.lastWornAt = row.worn_at
    }
  }
  return bySlug
}
