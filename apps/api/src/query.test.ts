import { describe, expect, it } from 'vitest'
import { toCorpus, type FragranceRow } from './corpus'
import { MAX_ADJUSTS, MAX_QUERY_TEXT } from '@fde/domain'
import { parseQueryBody, parseTextParam, queryFor, textParseFor } from './query'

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

describe('parseTextParam', () => {
  it('trims the text and rejects empty or overlong input', () => {
    expect(parseTextParam('  like colonia ')).toEqual({ ok: true, value: 'like colonia' })
    expect(parseTextParam(undefined)).toMatchObject({ ok: false })
    expect(parseTextParam('   ')).toMatchObject({ ok: false })
    expect(parseTextParam('x'.repeat(MAX_QUERY_TEXT + 1))).toMatchObject({ ok: false })
  })
})

describe('textParseFor', () => {
  it('reads the corpus spelling of concentrations and its pigment families', () => {
    expect(textParseFor(corpus, 'eau de parfum').query.filters).toEqual({ concentration: 'EDP' })
    expect(corpus.vocab.families.has('woods')).toBe(true)
  })

  it('resolves a confident name to its slug and passes an ambiguous one through', () => {
    const { query, ignored } = textParseFor(corpus, 'like eau duelle but less vanilla, cheaper')
    expect(query.anchor).toBe('eau-duelle')
    expect(query.adjust).toEqual([{ accord: 'vanilla', dir: 'less' }])
    expect(ignored).toEqual(['cheaper'])
    expect(textParseFor(corpus, 'like colonia').query.anchor).toBe('colonia')
  })
})

describe('queryFor vibes', () => {
  it('passes matched vibes through and reports unknown ones', () => {
    const result = queryFor(corpus, {
      anchor: 'eau-duelle',
      adjust: [],
      filters: {},
      vibes: ['earthy', 'gloomy'],
    })
    expect(result).toMatchObject({
      status: 'ok',
      vibes: [{ vibe: 'earthy', accords: ['woody'] }],
      unsupported: ['gloomy'],
    })
  })
})
