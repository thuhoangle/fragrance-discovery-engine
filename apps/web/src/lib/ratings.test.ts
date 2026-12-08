import { describe, expect, it } from 'vitest'
import {
  toUserRatings,
  VERDICT_SCORES,
  VERDICTS,
  verdictFromScore,
  type RatingRow,
} from './ratings'

const row = (over: Partial<RatingRow> = {}): RatingRow => ({
  fragrance_id: 'f-1',
  score: 2,
  updated_at: '2026-12-09T10:00:00Z',
  fragrances: { slug: 'santal-33-le-labo' },
  ...over,
})

describe('VERDICT_SCORES', () => {
  it('keeps every score inside the table check (−2..+2) and distinct', () => {
    const scores = VERDICTS.map((verdict) => VERDICT_SCORES[verdict])
    expect(scores).toEqual([2, 1, 0, -2])
    expect(new Set(scores).size).toBe(scores.length)
  })
})

describe('verdictFromScore', () => {
  it('round-trips every verdict', () => {
    for (const verdict of VERDICTS) {
      expect(verdictFromScore(VERDICT_SCORES[verdict])).toBe(verdict)
    }
  })

  it('reads the unused −1 as dislike', () => {
    expect(verdictFromScore(-1)).toBe('dislike')
  })

  it('returns null outside the table range', () => {
    expect(verdictFromScore(3)).toBeNull()
    expect(verdictFromScore(-3)).toBeNull()
    expect(verdictFromScore(0.5)).toBeNull()
  })
})

describe('toUserRatings', () => {
  it('flattens the embedded slug and maps the score', () => {
    expect(toUserRatings([row()])).toEqual([
      {
        fragranceId: 'f-1',
        slug: 'santal-33-le-labo',
        verdict: 'love',
        updatedAt: '2026-12-09T10:00:00Z',
      },
    ])
  })

  it('drops rows whose perfume did not come back or whose score is unknown', () => {
    const ratings = toUserRatings([
      row({ fragrance_id: 'a', score: 1 }),
      row({ fragrance_id: 'gone', fragrances: null }),
      row({ fragrance_id: 'odd', score: 7 }),
      row({ fragrance_id: 'b', score: -2, fragrances: { slug: 'b' } }),
    ])
    expect(ratings.map((r) => [r.fragranceId, r.verdict])).toEqual([
      ['a', 'like'],
      ['b', 'dislike'],
    ])
  })

  it('returns an empty list for no rows', () => {
    expect(toUserRatings([])).toEqual([])
  })
})
