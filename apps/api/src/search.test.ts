import { describe, expect, it } from 'vitest'
import { toCorpus, type FragranceRow } from './corpus'
import { MAX_NAME_LIMIT, MAX_QUERY_LENGTH, nameSearchFor, parseNameQuery } from './search'

function row(slug: string, name: string, brand: string, family: string): FragranceRow {
  return {
    slug,
    name,
    concentration: 'EDP',
    release_year: 2010,
    brands: { name: brand },
    families: { name: family },
    fragrance_notes: [{ position: 'base', notes: { name: 'Vanilla' } }],
    fragrance_accords: [],
  }
}

const corpus = toCorpus([
  row('aventus-creed', 'Aventus', 'Creed', 'Fruity'),
  row('viking-creed', 'Viking', 'Creed', 'Spices'),
  row('sycomore-chanel', 'Sycomore', 'Chanel', 'Woods'),
])

describe('parseNameQuery', () => {
  it('trims the query and defaults the limit', () => {
    expect(parseNameQuery({ q: '  aventus ' })).toEqual({ ok: true, query: { q: 'aventus', limit: 10 } })
  })

  it('accepts a family alone', () => {
    expect(parseNameQuery({ family: 'woods' })).toEqual({
      ok: true,
      query: { q: '', family: 'woods', limit: 10 },
    })
  })

  it('rejects a request with neither query nor family', () => {
    expect(parseNameQuery({ q: '  ' })).toMatchObject({ ok: false })
  })

  it('rejects an unknown family, including prototype keys', () => {
    expect(parseNameQuery({ family: 'woody' })).toMatchObject({ ok: false })
    expect(parseNameQuery({ family: 'toString' })).toMatchObject({ ok: false })
  })

  it('rejects an over-long query', () => {
    expect(parseNameQuery({ q: 'a'.repeat(MAX_QUERY_LENGTH) })).toMatchObject({ ok: true })
    expect(parseNameQuery({ q: 'a'.repeat(MAX_QUERY_LENGTH + 1) })).toMatchObject({ ok: false })
  })

  it('accepts limits from 1 to the cap and nothing else', () => {
    expect(parseNameQuery({ q: 'a', limit: String(MAX_NAME_LIMIT) })).toMatchObject({ ok: true })
    for (const limit of ['0', String(MAX_NAME_LIMIT + 1), '2.5', 'ten']) {
      expect(parseNameQuery({ q: 'a', limit })).toMatchObject({ ok: false })
    }
  })
})

describe('nameSearchFor', () => {
  it('returns card summaries with scores, best first', () => {
    const result = nameSearchFor(corpus, { q: 'sycomor', limit: 10 })
    expect(result.results[0]).toMatchObject({
      slug: 'sycomore-chanel',
      name: 'Sycomore',
      brand: 'Chanel',
      family: 'woods',
    })
    expect(result.results[0]?.score).toBeGreaterThan(0.5)
  })

  it('reports the total beyond the limit', () => {
    const result = nameSearchFor(corpus, { q: 'creed', limit: 1 })
    expect(result.results).toHaveLength(1)
    expect(result.total).toBe(2)
    expect(result.confident).toBe(false)
  })
})
