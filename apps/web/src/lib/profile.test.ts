import { describe, expect, it } from 'vitest'
import {
  basisWords,
  becauseVerb,
  leanWords,
  profileStatus,
  sharePercent,
  sourceVerdict,
  toProfileRequest,
} from './profile'
import type { UserRating } from './ratings'
import type { WardrobeItem } from './wardrobe'

const rating = (slug: string, verdict: UserRating['verdict']): UserRating => ({
  fragranceId: `id-${slug}`,
  slug,
  verdict,
  updatedAt: '2026-12-09T10:00:00Z',
})

const item = (slug: string, status: WardrobeItem['status']): WardrobeItem => ({
  id: `w-${slug}`,
  status,
  slug,
  name: slug,
  brand: 'B',
  family: null,
})

describe('toProfileRequest', () => {
  it('splits the wardrobe into wishlist and the rest, sorted by slug', () => {
    const request = toProfileRequest(
      [rating('b', 'dislike'), rating('a', 'love'), rating('c', 'meh')],
      [item('z', 'wishlist'), item('y', 'owned'), item('x', 'wishlist')],
    )
    expect(request).toEqual({
      ratings: [
        { slug: 'a', score: 2 },
        { slug: 'b', score: -2 },
        { slug: 'c', score: 0 },
      ],
      wishlist: ['x', 'z'],
      wardrobe: ['y'],
    })
  })

  it('makes the same request whatever order the lists arrive in', () => {
    const one = toProfileRequest([rating('a', 'like'), rating('b', 'love')], [])
    const two = toProfileRequest([rating('b', 'love'), rating('a', 'like')], [])
    expect(JSON.stringify(one)).toBe(JSON.stringify(two))
  })
})

describe('profileStatus', () => {
  it('waits on the session, then sign-in, then errors, then loading', () => {
    const base = { hasData: false, isError: false }
    expect(profileStatus({ ...base, sources: ['loading', 'checking-session'] })).toBe(
      'checking-session',
    )
    expect(profileStatus({ ...base, sources: ['signed-out', 'signed-out'] })).toBe('signed-out')
    expect(profileStatus({ ...base, sources: ['loading', 'error'] })).toBe('error')
    expect(profileStatus({ ...base, sources: ['loading', 'ready'] })).toBe('loading')
  })

  it('treats empty ratings or wardrobe as ready to ask', () => {
    const sources = ['empty', 'empty'] as const
    expect(profileStatus({ sources: [...sources], hasData: false, isError: false })).toBe('loading')
    expect(profileStatus({ sources: [...sources], hasData: true, isError: false })).toBe('ready')
    expect(profileStatus({ sources: [...sources], hasData: false, isError: true })).toBe('error')
  })

  it('keeps showing the last profile when a refetch fails', () => {
    expect(profileStatus({ sources: ['ready', 'ready'], hasData: true, isError: true })).toBe(
      'ready',
    )
  })
})

describe('leanWords', () => {
  it('says nothing about an axis inside the level band', () => {
    expect(leanWords({ freshWarm: 0.05, cleanSensual: -0.05 })).toBe(
      'you sit near the middle of the map',
    )
  })

  it('grades the lean and names both axes', () => {
    expect(leanWords({ freshWarm: 0.4, cleanSensual: -0.1 })).toBe(
      'you lean warm and a little soapy',
    )
    expect(leanWords({ freshWarm: -0.1, cleanSensual: 0.3 })).toBe(
      'you lean a little bright and skin-like',
    )
  })
})

describe('sourceVerdict', () => {
  const source = { id: 'a', name: 'A', brand: 'B' }
  it('names the verdict or the wishlist', () => {
    expect(sourceVerdict({ ...source, weight: 2, source: 'rating' })).toBe('love')
    expect(sourceVerdict({ ...source, weight: -2, source: 'rating' })).toBe('dislike')
    expect(sourceVerdict({ ...source, weight: 0.5, source: 'wishlist' })).toBe('on your wishlist')
  })
})

describe('sharePercent', () => {
  it('rounds the absolute share and floors at 1%', () => {
    expect(sharePercent(-0.234)).toBe('23%')
    expect(sharePercent(0.001)).toBe('1%')
  })
})

describe('basisWords', () => {
  it('mentions the wishlist only when it has entries', () => {
    expect(basisWords(8, 0)).toBe('from 8 ratings')
    expect(basisWords(1, 2)).toBe('from 1 rating and 2 on your wishlist')
  })
})

describe('becauseVerb', () => {
  const source = { id: 'a', name: 'A', brand: 'B', source: 'rating' as const }
  it('says love for a love and like for a like', () => {
    expect(becauseVerb({ ...source, weight: 2 })).toBe('love')
    expect(becauseVerb({ ...source, weight: 1 })).toBe('like')
  })
})
