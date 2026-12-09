import { describe, expect, it } from 'vitest'
import { MAX_WEARS, parseInsightsRequest } from './insights'

describe('parseInsightsRequest', () => {
  it('maps slugs to domain ids and keeps missing labels as null', () => {
    const body = { wears: [{ slug: 'a', season: 'summer', occasion: 'work' }, { slug: 'b' }] }
    expect(parseInsightsRequest(body)).toEqual({
      ok: true,
      wears: [
        { id: 'a', season: 'summer', occasion: 'work' },
        { id: 'b', season: null, occasion: null },
      ],
    })
  })

  it.each([
    ['a missing body', null],
    ['a non-array', { wears: 'x' }],
    ['a blank slug', { wears: [{ slug: '' }] }],
    ['a null wear', { wears: [null] }],
    ['a numeric season', { wears: [{ slug: 'a', season: 3 }] }],
    ['an empty occasion', { wears: [{ slug: 'a', occasion: '' }] }],
    ['an over-long label', { wears: [{ slug: 'a', season: 'x'.repeat(41) }] }],
  ])('rejects %s', (_, body) => {
    expect(parseInsightsRequest(body)).toMatchObject({ ok: false })
  })

  it('accepts the cap and rejects one past it', () => {
    const at = Array.from({ length: MAX_WEARS }, () => ({ slug: 'a' }))
    expect(parseInsightsRequest({ wears: at })).toMatchObject({ ok: true })
    expect(parseInsightsRequest({ wears: [...at, { slug: 'a' }] })).toEqual({
      ok: false,
      error: `more than ${MAX_WEARS} wears`,
    })
  })
})
