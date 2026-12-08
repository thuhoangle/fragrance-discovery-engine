import { describe, expect, it } from 'vitest'
import {
  draftFromLog,
  newDraft,
  OCCASIONS,
  seasonForDate,
  summarizeWears,
  toLocalInputValue,
  toWearLogs,
  toWearPayload,
  type WearDraft,
  type WearLog,
  type WearLogRow,
} from './wear-log-draft'

const row = (over: Partial<WearLogRow> = {}): WearLogRow => ({
  id: 'log-1',
  worn_at: '2026-12-09T03:00:00.000Z',
  season: 'winter',
  occasion: 'work',
  sprays: 3,
  longevity_hours: 6.5,
  projection: 3,
  rating: 4,
  notes: 'lovely drydown',
  ...over,
})

const draft = (over: Partial<WearDraft> = {}): WearDraft => ({
  wornAt: '2026-12-09T10:30',
  season: null,
  occasion: null,
  sprays: null,
  longevityHours: '',
  projection: null,
  rating: null,
  notes: '',
  ...over,
})

describe('seasonForDate', () => {
  it('maps each month to its northern meteorological season', () => {
    const seasons = Array.from({ length: 12 }, (_, month) => seasonForDate(new Date(2026, month, 15)))
    expect(seasons).toEqual([
      'winter', 'winter',
      'spring', 'spring', 'spring',
      'summer', 'summer', 'summer',
      'autumn', 'autumn', 'autumn',
      'winter',
    ])
  })
})

describe('toLocalInputValue', () => {
  it('formats local time, zero-padded, without a timezone', () => {
    expect(toLocalInputValue(new Date(2026, 0, 5, 7, 4))).toBe('2026-01-05T07:04')
  })

  it('round-trips through Date in local time', () => {
    const value = '2026-12-09T23:45'
    expect(toLocalInputValue(new Date(value))).toBe(value)
  })
})

describe('toWearLogs', () => {
  it('renames columns to camelCase', () => {
    expect(toWearLogs([row()])).toEqual([
      {
        id: 'log-1',
        wornAt: '2026-12-09T03:00:00.000Z',
        season: 'winter',
        occasion: 'work',
        sprays: 3,
        longevityHours: 6.5,
        projection: 3,
        rating: 4,
        notes: 'lovely drydown',
      },
    ])
  })

  it('reads a season or occasion outside the presets as unset', () => {
    const [log] = toWearLogs([row({ season: 'monsoon', occasion: 'gym' })])
    expect(log?.season).toBeNull()
    expect(log?.occasion).toBeNull()
  })
})

describe('newDraft', () => {
  const now = new Date(2026, 6, 1, 9, 0)

  it('starts at now with the season prefilled and nothing else set', () => {
    expect(newDraft(now, undefined)).toEqual(
      draft({ wornAt: '2026-07-01T09:00', season: 'summer' }),
    )
  })

  it('keeps only sprays and occasion from the last log', () => {
    const [last] = toWearLogs([row()]) as [WearLog]
    expect(newDraft(now, last)).toEqual(
      draft({ wornAt: '2026-07-01T09:00', season: 'summer', occasion: 'work', sprays: 3 }),
    )
  })
})

describe('draftFromLog', () => {
  it('loads every field for editing and survives a save unchanged', () => {
    const [log] = toWearLogs([row()]) as [WearLog]
    const result = toWearPayload(draftFromLog(log))
    expect(result).toEqual({
      ok: true,
      payload: {
        worn_at: '2026-12-09T03:00:00.000Z',
        season: 'winter',
        occasion: 'work',
        sprays: 3,
        longevity_hours: 6.5,
        projection: 3,
        rating: 4,
        notes: 'lovely drydown',
      },
    })
  })

  it('shows empty inputs for empty columns', () => {
    const [log] = toWearLogs([row({ longevity_hours: null, notes: null })]) as [WearLog]
    expect(draftFromLog(log)).toMatchObject({ longevityHours: '', notes: '' })
  })
})

describe('toWearPayload', () => {
  it('sends every optional column as null so an edit can clear it', () => {
    const result = toWearPayload(draft({ notes: '   ' }))
    expect(result.ok && result.payload).toEqual({
      worn_at: new Date('2026-12-09T10:30').toISOString(),
      season: null,
      occasion: null,
      sprays: null,
      longevity_hours: null,
      projection: null,
      rating: null,
      notes: null,
    })
  })

  it('accepts the edges of every range', () => {
    for (const over of [
      { sprays: 0 },
      { sprays: 30 },
      { longevityHours: '0' },
      { longevityHours: ' 48 ' },
      { longevityHours: '7.5' },
      { projection: 1, rating: 5 },
      { notes: 'x'.repeat(280) },
    ]) {
      expect(toWearPayload(draft(over)).ok, JSON.stringify(over)).toBe(true)
    }
  })

  it('rejects values the table or the form would not hold', () => {
    for (const over of [
      { wornAt: '' },
      { sprays: -1 },
      { sprays: 1.5 },
      { sprays: 31 },
      { longevityHours: '-1' },
      { longevityHours: 'six' },
      { longevityHours: '49' },
      { projection: 0 },
      { projection: 6 },
      { rating: 2.5 },
      { notes: 'x'.repeat(281) },
    ]) {
      expect(toWearPayload(draft(over)).ok, JSON.stringify(over)).toBe(false)
    }
  })

  it('trims the note and parses longevity', () => {
    const result = toWearPayload(draft({ notes: '  rain  ', longevityHours: '4' }))
    expect(result.ok && result.payload).toMatchObject({ notes: 'rain', longevity_hours: 4 })
  })

  it('writes only preset occasions', () => {
    for (const occasion of OCCASIONS) {
      const result = toWearPayload(draft({ occasion }))
      expect(result.ok && result.payload.occasion).toBe(occasion)
    }
  })
})

describe('summarizeWears', () => {
  it('counts wears and keeps the latest per slug, whatever the row order', () => {
    const summary = summarizeWears([
      { worn_at: '2026-12-01T10:00:00Z', fragrances: { slug: 'a' } },
      { worn_at: '2026-12-08T10:00:00Z', fragrances: { slug: 'a' } },
      { worn_at: '2026-12-05T10:00:00Z', fragrances: { slug: 'a' } },
      { worn_at: '2026-11-01T10:00:00Z', fragrances: { slug: 'b' } },
      { worn_at: '2026-12-09T10:00:00Z', fragrances: null },
    ])
    expect(Object.fromEntries(summary)).toEqual({
      a: { count: 3, lastWornAt: '2026-12-08T10:00:00Z' },
      b: { count: 1, lastWornAt: '2026-11-01T10:00:00Z' },
    })
  })

  it('returns an empty map for no rows', () => {
    expect(summarizeWears([]).size).toBe(0)
  })
})
