import { describe, expect, it } from 'vitest'
import { buildFeatures } from '../src/features'
import { parseQuery, queryVocab } from '../src/parse-query'
import { buildNameIndex } from '../src/search'
import { SEED } from '../src/seed'
import { EVAL_CASES, EVAL_EXTRA, grade } from './parse-query.eval-cases'

const PERFUMES = [...SEED, ...EVAL_EXTRA]
const VECTORS = buildFeatures(PERFUMES).vectors
const VOCAB = queryVocab(VECTORS)
const INDEX = buildNameIndex(
  PERFUMES.map((p) => ({ slug: p.id, name: p.name, brand: p.brand, family: null })),
)
const SLUGS = new Set(PERFUMES.map((p) => p.id))
const EVAL_FLOOR = 0.85

const outcomes = EVAL_CASES.map(({ text, expect: want }) => {
  const { query, ignored } = parseQuery(text, VOCAB, INDEX)
  return { query, outcome: grade(text, want, query, ignored) }
})

describe('parser eval (M6 slice ③)', () => {
  it(`parses at least ${EVAL_FLOOR * 100}% of the owner-reviewed queries correctly`, () => {
    const correct = outcomes.filter(({ outcome }) => outcome.correct).length
    const report = outcomes
      .filter(({ outcome }) => !outcome.correct)
      .map(({ outcome }) => `  "${outcome.text}"  ${outcome.misses.join('; ')}`)
    const summary = `parser eval: ${correct}/${outcomes.length} correct\n${report.join('\n')}`
    expect(correct / outcomes.length, summary).toBeGreaterThanOrEqual(EVAL_FLOOR)
  })

  it('never returns an anchor that is neither a corpus slug nor the words typed', () => {
    for (const { query, outcome } of outcomes) {
      if (query.anchor === undefined || SLUGS.has(query.anchor)) continue
      expect(outcome.text.toLowerCase()).toContain(query.anchor)
    }
  })

  it('only names accords, notes and concentrations the corpus has', () => {
    for (const { query } of outcomes) {
      for (const { accord } of query.adjust) expect(VOCAB.accords).toContain(accord)
      if (query.filters.note) expect(VOCAB.notes).toContain(query.filters.note)
      if (query.filters.concentration) {
        expect([...VOCAB.concentrations.values()]).toContain(query.filters.concentration)
      }
    }
  })
})
