import { describe, expect, it } from 'vitest'
import { toCorpus, type FragranceRow } from './corpus'
import { MAX_ADJUSTS } from '@fde/domain'
import { parseQueryBody, queryFor } from './query'

function row(slug: string, name: string, accords: string[], notes: string[]): FragranceRow {
  return {
    slug,
    name,
    concentration: 'EDP',
    release_year: 2010,
    brands: { name: 'House' },
    families: { name: 'Woods' },
    fragrance_notes: notes.map((n) => ({ position: 'base' as const, notes: { name: n } })),
    fragrance_accords: accords.map((a) => ({ strength: 1, accords: { name: a } })),
  }
}

const corpus = toCorpus([
  row('eau-duelle', 'Eau Duelle', ['vanilla', 'spicy'], ['Vanilla', 'Cardamom']),
  row('vanilla-wood', 'Vanilla Wood', ['vanilla', 'woody'], ['Vanilla', 'Cedar']),
  row('spiced-cedar', 'Spiced Cedar', ['spicy', 'woody'], ['Cardamom', 'Cedar']),
  row('colonia-a', 'Colonia', ['citrus'], ['Bergamot']),
  row('colonia-b', 'Colonia', ['citrus', 'woody'], ['Bergamot', 'Cedar']),
])

describe('parseQueryBody', () => {
  it('fills the missing lists and trims the text', () => {
    expect(parseQueryBody({ anchor: ' eau duelle ' })).toEqual({
      ok: true,
      query: { anchor: 'eau duelle', adjust: [], filters: {}, vibes: [] },
    })
  })

  it('keeps a full query', () => {
    const body = {
      anchor: 'eau-duelle',
      adjust: [{ accord: 'vanilla', dir: 'less' }],
      context: { season: 'summer', time: 'day' },
      filters: { family: 'woods', concentration: 'EDP' },
      vibes: ['clean'],
    }
    expect(parseQueryBody(body)).toEqual({ ok: true, query: body })
  })

  it.each([
    ['a non-object body', null],
    ['a list body', []],
    ['a numeric anchor', { anchor: 7 }],
    ['an unknown direction', { adjust: [{ accord: 'vanilla', dir: 'lots' }] }],
    ['the same accord twice', { adjust: [{ accord: 'vanilla', dir: 'more' }, { accord: 'vanilla', dir: 'less' }] }],
    ['too many adjustments', { adjust: Array.from({ length: MAX_ADJUSTS + 1 }, (_, i) => ({ accord: `a${i}`, dir: 'more' })) }],
    ['an unknown season', { context: { season: 'monsoon' } }],
    ['a prototype key as season', { context: { season: 'toString' } }],
    ['a numeric filter', { filters: { family: 3 } }],
    ['a blank vibe', { vibes: ['  '] }],
    ['an overlong anchor', { anchor: 'x'.repeat(101) }],
  ])('rejects %s', (_label, body) => {
    expect(parseQueryBody(body)).toMatchObject({ ok: false })
  })
})

describe('queryFor', () => {
  it('returns the anchor and rows as card summaries', () => {
    const result = queryFor(corpus, {
      anchor: 'Eau Duelle',
      adjust: [{ accord: 'vanilla', dir: 'less' }],
      filters: {},
      vibes: [],
    })
    expect(result).toMatchObject({
      status: 'ok',
      anchor: { slug: 'eau-duelle', brand: 'House', accords: ['vanilla', 'spicy'] },
    })
    if (result.status !== 'ok') return
    expect(result.rows[0]).toMatchObject({
      slug: 'spiced-cedar',
      name: 'Spiced Cedar',
      adjusted: [{ accord: 'vanilla', dir: 'less', met: true }],
    })
  })

  it('offers summaries to pick from for an ambiguous anchor', () => {
    const result = queryFor(corpus, { anchor: 'colonia', adjust: [], filters: {}, vibes: [] })
    expect(result.status).toBe('pick-anchor')
    if (result.status === 'pick-anchor') {
      expect(result.choices.map((c) => c.name)).toEqual(['Colonia', 'Colonia'])
    }
  })
})
