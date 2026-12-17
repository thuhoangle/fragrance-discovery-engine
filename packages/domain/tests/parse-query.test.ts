import { describe, expect, it } from 'vitest'
import { noteAdjusts, parseQuery, queryVocab, type QueryVocab } from '../src/parse-query'
import { MAX_ADJUSTS } from '../src/query'
import { buildNameIndex } from '../src/search'
import type { FeatureVector } from '../src/types'

function vec(
  id: string,
  name: string,
  accords: string[],
  notes: string[],
  options: { family?: string; concentration?: string } = {},
): FeatureVector {
  return {
    perfume: {
      id,
      brand: 'House',
      name,
      ...(options.concentration && { concentration: options.concentration }),
      notes: { top: [], middle: [], base: [] },
      accords,
    },
    accords: Object.fromEntries(accords.map((a) => [a, 1])),
    notes: Object.fromEntries(notes.map((n) => [n, 1])),
    ...(options.family && { family: options.family }),
    dims: null,
    completeness: 1,
  }
}

const VECTORS = [
  vec('aventus', 'Aventus', ['fruity', 'woody'], ['pineapple', 'birch'], { concentration: 'EDP' }),
  vec('oud-wood', 'Oud Wood', ['woody', 'smoky'], ['oud', 'rosewood'], { concentration: 'EDP' }),
  vec('sweet-one', 'Candy', ['sweet', 'gourmand'], ['vanilla', 'caramel'], { concentration: 'EDT' }),
  vec('rose-one', 'Rose Garden', ['floral'], ['rose'], { family: 'leather' }),
  vec('colonia-a', 'Colonia Essenza', ['citrus'], ['bergamot']),
  vec('colonia-b', 'Colonia Intensa', ['citrus', 'spicy'], ['bergamot', 'ginger']),
  vec('fresh-one', 'Splash', ['fresh', 'aquatic', 'green', 'powdery', 'animal'], ['sea']),
]
const VOCAB = queryVocab(VECTORS)
const INDEX = buildNameIndex(
  VECTORS.map((v) => ({ slug: v.perfume.id, name: v.perfume.name, brand: 'House', family: null })),
)
const parse = (text: string, vocab: QueryVocab = VOCAB) => parseQuery(text, vocab, INDEX)
const adjusts = (text: string) => parse(text).query.adjust.map((a) => `${a.dir} ${a.accord}`)

describe('queryVocab', () => {
  it('keeps the corpus spelling of each concentration under its canonical key', () => {
    expect(VOCAB.concentrations.get('edp')).toBe('EDP')
    expect(VOCAB.concentrations.get('edt')).toBe('EDT')
    const seedStyle = queryVocab([vec('x', 'X', [], [], { concentration: 'Eau de Parfum' })])
    expect(seedStyle.concentrations.get('edp')).toBe('Eau de Parfum')
  })
})

describe('parseQuery anchors', () => {
  it.each([
    ['like aventus', 'aventus'],
    ['similar to Aventus', 'aventus'],
    ['dupe of aventus', 'aventus'],
    ['alternative to aventus', 'aventus'],
    ['aventus but fresher', 'aventus'],
  ])('%s → %s', (text, slug) => {
    expect(parse(text).query.anchor).toBe(slug)
  })

  it('passes an ambiguous name through as typed, so the user picks', () => {
    expect(parse('like colonia').query.anchor).toBe('colonia')
  })

  it('never turns a lone vocabulary word into a perfume', () => {
    const { query } = parse('I like woody things')
    expect(query.anchor).toBeUndefined()
    expect(query.adjust).toEqual([{ accord: 'woody', dir: 'more' }])
  })

  it('accepts a name made of vocabulary words when it is the whole name', () => {
    expect(parse('like oud wood').query.anchor).toBe('oud-wood')
    expect(parse('oud wood for winter').query.anchor).toBe('oud-wood')
  })

  it('leaves the anchor out when nothing names a perfume', () => {
    expect(parse('smoky woods').query.anchor).toBeUndefined()
  })
})

describe('parseQuery adjustments', () => {
  it.each([
    ['less woody', ['less woody']],
    ['without smoke', ['less smoky']],
    ['no fruits', ['less fruity']],
    ['not too sweet', ['less sweet']],
    ['isn’t too smoky', ['less smoky']],
    ['more fresh', ['more fresh']],
    ['extra flowers', ['more floral']],
    ['woody', ['more woody']],
  ])('%s → %j', (text, expected) => {
    expect(adjusts(text)).toEqual(expected)
  })

  it('carries the direction over "and" and "or"', () => {
    expect(adjusts('less woody and smoky')).toEqual(['less woody', 'less smoky'])
    expect(adjusts('less woody or smoky')).toEqual(['less woody', 'less smoky'])
  })

  it('drops the direction at a comma or another word', () => {
    expect(adjusts('less woody, smoky')).toEqual(['less woody', 'more smoky'])
    expect(adjusts('less woody for summer smoky')).toEqual(['less woody', 'more smoky'])
  })

  it('keeps the first direction when an accord repeats', () => {
    expect(adjusts('less woody but more woody')).toEqual(['less woody'])
  })

  it(`stops at ${MAX_ADJUSTS} adjustments`, () => {
    const text = 'woody smoky fruity sweet gourmand floral citrus spicy fresh aquatic green'
    expect(parse(text).query.adjust).toHaveLength(MAX_ADJUSTS)
  })

  it('uses an alias only when this corpus has the accord it points to', () => {
    const noSweet = queryVocab(VECTORS.filter((v) => v.perfume.id !== 'sweet-one').concat(
      vec('g', 'G', ['gourmand'], []),
    ))
    expect(parse('less sweet', noSweet).query.adjust).toEqual([{ accord: 'gourmand', dir: 'less' }])
  })
})

describe('parseQuery context and filters', () => {
  it('reads seasons, synonyms and times of day', () => {
    expect(parse('hot days').query.context).toEqual({ season: 'summer', time: 'day' })
    expect(parse('winter night').query.context).toEqual({ season: 'winter', time: 'night' })
    expect(parse('date night').query.context).toEqual({ time: 'night' })
    expect(parse('fall evenings').query.context).toEqual({ season: 'autumn', time: 'night' })
  })

  it('maps a concentration to the corpus spelling', () => {
    expect(parse('an edp').query.filters).toEqual({ concentration: 'EDP' })
    expect(parse('eau de toilette').query.filters).toEqual({ concentration: 'EDT' })
  })

  it('reports a concentration this corpus does not have', () => {
    const { query, ignored } = parse('extrait')
    expect(query.filters).toEqual({})
    expect(ignored).toEqual(['extrait'])
  })

  it('filters by a family name and by a note', () => {
    expect(parse('leather').query.filters).toEqual({ family: 'leather' })
    expect(parse('with rose').query.filters).toEqual({ note: 'rose' })
  })
})

describe('parseQuery honesty', () => {
  it('lists the words it could not use, once each, in order', () => {
    expect(parse('office-safe woody, office').ignored).toEqual(['office', 'safe'])
  })

  it('returns an empty query for empty or noise-only text', () => {
    for (const text of ['', '   ', 'a the something', '!!!']) {
      const { query, ignored } = parse(text)
      expect(query).toEqual({ adjust: [], filters: {}, vibes: [] })
      expect(ignored).toEqual([])
    }
  })

  it('reports non-Latin text instead of guessing', () => {
    const { query } = parse('香水 like 香水')
    expect(query.anchor).toBeUndefined()
    expect(query.adjust).toEqual([])
  })
})

describe('noteAdjusts', () => {
  it('stands a note in for its strongest accord this corpus has', () => {
    expect(noteAdjusts('oud', 'less', VOCAB)).toEqual([{ accord: 'woody', dir: 'less' }])
    expect(noteAdjusts('vanilla', 'more', VOCAB)).toEqual([{ accord: 'sweet', dir: 'more' }])
  })

  it('skips accords the corpus lacks and links below the floor', () => {
    const noWoody = queryVocab([vec('x', 'X', ['smoky', 'resinous'], ['oud'])])
    expect(noteAdjusts('oud', 'less', noWoody)).toEqual([{ accord: 'resinous', dir: 'less' }])
    const smokyOnly = queryVocab([vec('x', 'X', ['smoky'], ['oud'])])
    expect(noteAdjusts('oud', 'less', smokyOnly)).toEqual([])
  })

  it('returns nothing for a note the map does not know', () => {
    expect(noteAdjusts('rosewood', 'less', VOCAB)).toEqual([])
  })

  it('turns "no oud" into an adjustment instead of an unknown word', () => {
    const { query, ignored } = parse('no oud, more fresh')
    expect(query.adjust).toEqual([
      { accord: 'woody', dir: 'less' },
      { accord: 'fresh', dir: 'more' },
    ])
    expect(ignored).toEqual([])
  })
})

describe('parseQuery review fixes', () => {
  it('keeps known words after an unresolved "like X" name', () => {
    const { query } = parse('like colonia summer')
    expect(query.anchor).toBe('colonia')
    expect(query.context).toEqual({ season: 'summer' })
  })

  it('reports a second season, time or concentration it cannot use', () => {
    expect(parse('summer or winter').ignored).toEqual(['winter'])
    expect(parse('day or night').ignored).toEqual(['night'])
    expect(parse('edp or edt').ignored).toEqual(['edt'])
  })
})

describe('parseQuery names with connector words', () => {
  const vectors = [
    vec('no5', 'No 5', ['floral', 'powdery'], ['rose']),
    vec('ofg', 'Oud for Greatness', ['woody', 'smoky'], ['oud']),
    vec('lip', 'Lost in Paradise', ['fruity'], ['pear']),
    vec('aventus', 'Aventus', ['fruity', 'woody'], ['pineapple']),
    // The tail of each name alone is ambiguous, so only the whole name resolves.
    vec('5-pop', '5 Pop', ['fruity'], ['pear']),
    vec('greatness-intense', 'Greatness Intense', ['woody'], ['oud']),
    vec('paradise-found', 'Paradise Found', ['floral'], ['rose']),
  ]
  const vocab = queryVocab(vectors)
  const index = buildNameIndex(
    vectors.map((v) => ({ slug: v.perfume.id, name: v.perfume.name, brand: 'House', family: null })),
  )
  const read = (text: string) => parseQuery(text, vocab, index)

  it.each([
    ['like no 5', 'no5'],
    ['like no 5 but less floral', 'no5'],
    ['like oud for greatness, for winter', 'ofg'],
    ['lost in paradise but less fruity', 'lip'],
  ])('%s → %s', (text, slug) => {
    expect(read(text).query.anchor).toBe(slug)
  })

  it('still reads the connector words that are not part of the name', () => {
    const { query } = read('like aventus but less fruity for summer')
    expect(query.anchor).toBe('aventus')
    expect(query.adjust).toEqual([{ accord: 'fruity', dir: 'less' }])
    expect(query.context).toEqual({ season: 'summer' })
  })

  it('parses a long query of tiny words without failing', () => {
    const text = `${'q '.repeat(95)}aventus`.slice(0, 200)
    const { query, ignored } = read(text)
    expect(query.adjust).toEqual([])
    expect(ignored).toContain('q')
  })

  it('finds a name late in an ordinary-length query', () => {
    const text = 'something fresh and clean for hot summer days at the office, like aventus'
    expect(read(text).query.anchor).toBe('aventus')
  })
})

describe('parseQuery keeps words after a name that would still match with them', () => {
  const vectors = [
    vec('grey-vetiver', 'Grey Vetiver', ['woody', 'fresh'], ['vetiver']),
    vec('vetiver', 'Vetiver', ['woody'], ['vetiver']),
  ]
  const index = buildNameIndex(
    vectors.map((v) => ({ slug: v.perfume.id, name: v.perfume.name, brand: 'House', family: null })),
  )
  it('releases "for autumn mornings" back to the scan', () => {
    const text = 'like grey vetiver for autumn mornings'
    const { query } = parseQuery(text, queryVocab(vectors), index)
    expect(query.anchor).toBe('grey-vetiver')
    expect(query.context).toEqual({ season: 'autumn', time: 'day' })
  })
})

describe('parseQuery brand after the name', () => {
  it('keeps "by <brand>" inside the anchor instead of listing it as not understood', () => {
    const vectors = [vec('aventus', 'Aventus', ['fruity'], ['pineapple'])]
    const index = buildNameIndex([
      { slug: 'aventus', name: 'Aventus', brand: 'Creed', family: null },
    ])
    const text = 'like aventus by creed, for summer'
    const { query, ignored } = parseQuery(text, queryVocab(vectors), index)
    expect(query.anchor).toBe('aventus')
    expect(query.context).toEqual({ season: 'summer' })
    expect(ignored).toEqual([])
  })
})

describe('parseQuery vibes', () => {
  it('reads a mood word as a vibe next to accords and context', () => {
    const { query } = parse('dark woods for winter')
    expect(query.vibes).toEqual(['dark'])
    expect(query.adjust).toEqual([{ accord: 'woody', dir: 'more' }])
    expect(query.context).toEqual({ season: 'winter' })
  })

  it('prefers an accord over a vibe of the same name', () => {
    expect(parse('fresh').query).toMatchObject({
      vibes: [],
      adjust: [{ accord: 'fresh', dir: 'more' }],
    })
  })

  it('reports a negated vibe instead of guessing what "less" means for it', () => {
    const { query, ignored } = parse('less dark')
    expect(query.vibes).toEqual([])
    expect(ignored).toEqual(['dark'])
  })

  it('keeps each vibe once and reports those past the cap', () => {
    const { query, ignored } = parse('dark dark moody edgy bold intense rich opulent exotic cozy')
    expect(query.vibes).toEqual(
      ['dark', 'moody', 'edgy', 'bold', 'intense', 'rich', 'opulent', 'exotic'],
    )
    expect(ignored).toEqual(['cozy'])
  })
})
