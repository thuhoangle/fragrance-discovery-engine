// Prints the M6 parser eval case by case: `pnpm eval:parser`. The same cases run in
// CI as packages/domain/tests/parse-query.eval.test.ts with an 85% floor.
import { buildFeatures, buildNameIndex, parseQuery, queryVocab, SEED } from '../packages/domain/src/index.ts'
import { EVAL_CASES, EVAL_EXTRA, grade } from '../packages/domain/tests/parse-query.eval-cases.ts'

const perfumes = [...SEED, ...EVAL_EXTRA]
const vocab = queryVocab(buildFeatures(perfumes).vectors)
const index = buildNameIndex(
  perfumes.map((p) => ({ slug: p.id, name: p.name, brand: p.brand, family: null })),
)

let correct = 0
for (const { text, expect } of EVAL_CASES) {
  const { query, ignored } = parseQuery(text, vocab, index)
  const outcome = grade(text, expect, query, ignored)
  if (outcome.correct) correct++
  const mark = outcome.correct ? 'ok  ' : 'MISS'
  const notes = [...outcome.misses, ...(ignored.length > 0 ? [`ignored: ${ignored.join(', ')}`] : [])]
  console.log(`${mark} ${text}${notes.length > 0 ? `\n       ${notes.join('\n       ')}` : ''}`)
}
console.log(`\n${correct}/${EVAL_CASES.length} correct (${Math.round((correct / EVAL_CASES.length) * 100)}%)`)
