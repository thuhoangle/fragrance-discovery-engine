import { describe, expect, it } from 'vitest'
import { MAX_PROFILE_ENTRIES, parseProfileRequest } from './profile'

describe('parseProfileRequest', () => {
  it('maps slugs to domain ids and keeps the wishlist', () => {
    const body = { ratings: [{ slug: 'a', score: 2 }, { slug: 'b', score: -2 }], wishlist: ['c'] }
    expect(parseProfileRequest(body)).toEqual({
      ok: true,
      request: {
        ratings: [
          { id: 'a', score: 2 },
          { id: 'b', score: -2 },
        ],
        wishlist: ['c'],
        wardrobe: [],
      },
    })
  })

  it('takes an optional wardrobe list', () => {
    const body = { ratings: [], wishlist: [], wardrobe: ['owned-one'] }
    expect(parseProfileRequest(body)).toMatchObject({
      ok: true,
      request: { wardrobe: ['owned-one'] },
    })
  })

  it('accepts an empty profile', () => {
    expect(parseProfileRequest({ ratings: [], wishlist: [] })).toMatchObject({ ok: true })
  })

  it.each([
    ['a non-object body', null],
    ['missing arrays', { ratings: [] }],
    ['a score out of range', { ratings: [{ slug: 'a', score: 3 }], wishlist: [] }],
    ['a fractional score', { ratings: [{ slug: 'a', score: 0.5 }], wishlist: [] }],
    ['a string score', { ratings: [{ slug: 'a', score: '2' }], wishlist: [] }],
    ['a blank slug', { ratings: [{ slug: '', score: 1 }], wishlist: [] }],
    ['a null rating', { ratings: [null], wishlist: [] }],
    [
      'a duplicate rating',
      { ratings: [{ slug: 'a', score: 1 }, { slug: 'a', score: 2 }], wishlist: [] },
    ],
    ['a non-string wishlist entry', { ratings: [], wishlist: [7] }],
    ['a non-array wardrobe', { ratings: [], wishlist: [], wardrobe: 'x' }],
    ['a blank wardrobe entry', { ratings: [], wishlist: [], wardrobe: [''] }],
  ])('rejects %s', (_, body) => {
    expect(parseProfileRequest(body)).toMatchObject({ ok: false })
  })

  it('accepts the entry cap and rejects one past it', () => {
    const wishlist = Array.from({ length: MAX_PROFILE_ENTRIES }, (_, i) => `p-${i}`)
    expect(parseProfileRequest({ ratings: [], wishlist })).toMatchObject({ ok: true })
    expect(parseProfileRequest({ ratings: [{ slug: 'x', score: 1 }], wishlist })).toEqual({
      ok: false,
      error: `more than ${MAX_PROFILE_ENTRIES} entries`,
    })
  })
})
