#!/usr/bin/env node
/**
 * M3: how well the engine agrees with (1) the hand-labelled golden set and (2)
 * Scento's own neighbour lists, over the corpus exactly as the API serves it,
 * for several scoring variants side by side. Read-only: it selects from
 * Supabase with the service key and writes nothing.
 *
 *   pnpm eval:agreement
 *   (needs SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY in the root .env,
 *   and data/scento/seed.jsonl from `pnpm catalog:scento` for the Scento part)
 *
 * Run it before and after any change to SIM_WEIGHTS or the completeness penalty,
 * and paste both tables into the PR.
 */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { getCorpus, type Corpus } from '../apps/api/src/corpus.ts'
import {
  completenessPenalty,
  PENALTY_FLOOR,
  SIM_WEIGHTS,
  similarity,
  type SimilarityWeights,
} from '../packages/domain/src/similarity.ts'
import { normalizeNote } from '../packages/domain/src/normalize.ts'
import type { FeatureVector } from '../packages/domain/src/types.ts'

const GOLDEN = 'spike/golden.json'
const SCENTO = 'data/scento/seed.jsonl'
const LABELS = ['very_similar', 'somewhat', 'not'] as const
type Label = (typeof LABELS)[number]

interface Variant {
  name: string
  weights: SimilarityWeights
  /** completeness (min of the pair) → score multiplier */
  penalty: (completeness: number) => number
}

const VARIANTS: Variant[] = [
  {
    name: `live (floor ${PENALTY_FLOOR})`,
    weights: SIM_WEIGHTS,
    penalty: (c) => completenessPenalty(c),
  },
  // Before M3 the score was raw × completeness, i.e. floor 0.
  { name: 'floor 0 (pre-M3)', weights: SIM_WEIGHTS, penalty: (c) => completenessPenalty(c, 0) },
  { name: 'floor 0.25', weights: SIM_WEIGHTS, penalty: (c) => completenessPenalty(c, 0.25) },
  { name: 'no penalty', weights: SIM_WEIGHTS, penalty: () => 1 },
]

interface GoldenPair {
  label: Label
  a: { name: string; brand: string }
  b: { name: string; brand: string }
}

interface ScentoRow {
  slug: string
  neighbours: { slug: string | null; name: string | null; house: string | null }[]
}

function loadEnv(): void {
  if (!existsSync('.env')) return
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const i = line.indexOf('=')
    if (i <= 0 || line.trimStart().startsWith('#')) continue
    const key = line.slice(0, i).trim()
    process.env[key] ??= line.slice(i + 1).trim().replace(/^"|"$/g, '')
  }
}

const key = (s: string) => normalizeNote(s)
/** 'Dolce & Gabbana' and 'Dolce&Gabbana' are one house. */
const brandKey = (s: string) => key(s).replace(/[^a-z0-9]/g, '')
/**
 * The golden file spells out EDT/EDP in the name ("Sauvage Eau de Toilette"); the
 * corpus often keeps it in `concentration` ("Sauvage", EDT) but not always ("Sauvage
 * Eau de Parfum"). So a looked-up name is tried as written first, then without that
 * suffix. Only those two suffixes go: dropping "Parfum" or "pour Homme" would turn
 * YSL "Opium Parfum" into "Opium" pour Homme.
 */
const lookupKeys = (s: string) => [
  ...new Set([key(s), key(s.replace(/\s+eau de (toilette|parfum)$/i, ''))]),
]

/** Name + brand → slug (corpus names may repeat the brand), else a unique name match. */
function slugIndex(corpus: Corpus) {
  const byBrandName = new Map<string, string>()
  const byName = new Map<string, string[]>()
  for (const v of corpus.dataset.vectors) {
    const { id, name, brand } = v.perfume
    const names = new Set([key(name)])
    const prefix = `${key(brand)} `
    if (key(name).startsWith(prefix)) names.add(key(name).slice(prefix.length))
    for (const n of names) {
      byBrandName.set(`${brandKey(brand)}|${n}`, id)
      byName.set(n, [...(byName.get(n) ?? []), id])
    }
  }
  return (name: string, brand: string | null): string | null => {
    for (const n of lookupKeys(name)) {
      const exact = brand ? byBrandName.get(`${brandKey(brand)}|${n}`) : undefined
      if (exact) return exact
    }
    for (const n of lookupKeys(name)) {
      const named = byName.get(n)
      if (named?.length === 1) return named[0]!
    }
    return null
  }
}

/** Every candidate's score against `base` under a variant, best first. */
function ranking(base: FeatureVector, vectors: FeatureVector[], variant: Variant): string[] {
  return vectors
    .filter((v) => v !== base)
    .map((v) => {
      const r = similarity(base, v, variant.weights)
      return { id: v.perfume.id, score: r.raw * variant.penalty(r.completeness) }
    })
    .sort((x, y) => y.score - x.score)
    .map((x) => x.id)
}

function pairScore(a: FeatureVector, b: FeatureVector, variant: Variant): number {
  const r = similarity(a, b, variant.weights)
  return r.raw * variant.penalty(r.completeness)
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN)
const median = (xs: number[]) => {
  if (!xs.length) return NaN
  const s = [...xs].sort((x, y) => x - y)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

interface GoldenResolved {
  label: Label
  a: FeatureVector
  b: FeatureVector
  title: string
}

function resolveGolden(corpus: Corpus, find: ReturnType<typeof slugIndex>) {
  const pairs = (JSON.parse(readFileSync(GOLDEN, 'utf8')) as { pairs: GoldenPair[] }).pairs
  const found: GoldenResolved[] = []
  const missing: string[] = []
  for (const p of pairs) {
    const a = find(p.a.name, p.a.brand)
    const b = find(p.b.name, p.b.brand)
    const names = `${p.a.brand} ${p.a.name} ↔ ${p.b.brand} ${p.b.name}`
    const title = `${names}  [${a ?? '?'} ↔ ${b ?? '?'}]`
    const va = a ? corpus.vectorBySlug.get(a) : undefined
    const vb = b ? corpus.vectorBySlug.get(b) : undefined
    if (va && vb) found.push({ label: p.label, a: va, b: vb, title })
    else {
      const sides = [!va && 'a', !vb && 'b'].filter(Boolean).join(', ')
      missing.push(`${p.label.padEnd(12)} ${title}  (missing: ${sides})`)
    }
  }
  return { found, missing }
}

/**
 * Rank of b in a's list (and a in b's, averaged: similarity is symmetric but the
 * candidate pools differ), plus pairwise label agreement: over every two pairs with
 * different labels, how often the more-similar label scores higher (0.5 = chance).
 */
function goldenMetrics(pairs: GoldenResolved[], vectors: FeatureVector[], variant: Variant) {
  const rows = pairs.map((p) => {
    const ab = ranking(p.a, vectors, variant).indexOf(p.b.perfume.id) + 1
    const ba = ranking(p.b, vectors, variant).indexOf(p.a.perfume.id) + 1
    return { ...p, rank: (ab + ba) / 2, score: pairScore(p.a, p.b, variant) }
  })
  let agree = 0
  let total = 0
  for (const x of rows) {
    for (const y of rows) {
      if (LABELS.indexOf(x.label) >= LABELS.indexOf(y.label)) continue
      total++
      if (x.score > y.score) agree++
      else if (x.score === y.score) agree += 0.5
    }
  }
  const ranksOf = (label: Label) => rows.filter((r) => r.label === label).map((r) => r.rank)
  return { rows, agreement: total ? agree / total : NaN, ranksOf }
}

function scentoMetrics(corpus: Corpus, find: ReturnType<typeof slugIndex>, variant: Variant) {
  const rows = readFileSync(SCENTO, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as ScentoRow)
  const ranks: number[] = []
  let anchors = 0
  for (const row of rows) {
    const anchor = corpus.vectorBySlug.get(row.slug)
    if (!anchor) continue
    const targets = row.neighbours
      .map((nb) => {
        if (nb.slug && corpus.vectorBySlug.has(nb.slug)) return nb.slug
        return nb.name ? find(nb.name, nb.house) : null
      })
      .filter((id): id is string => id !== null && id !== row.slug)
    if (targets.length === 0) continue
    anchors++
    const order = ranking(anchor, corpus.dataset.vectors, variant)
    for (const id of targets) {
      const rank = order.indexOf(id) + 1
      if (rank > 0) ranks.push(rank)
    }
  }
  return {
    anchors,
    hits: ranks.length,
    meanRank: mean(ranks),
    medianRank: median(ranks),
    top10: topTenShare(ranks),
  }
}

const f1 = (x: number) => (Number.isNaN(x) ? 'n/a' : x.toFixed(1))
const f3 = (x: number) => (Number.isNaN(x) ? 'n/a' : x.toFixed(3))
const pct = (x: number) => (Number.isNaN(x) ? 'n/a' : `${(x * 100).toFixed(0)}%`)
const topTenShare = (ranks: number[]) => ranks.filter((r) => r <= 10).length / ranks.length

function table(title: string, header: string[], body: [string, ...string[]][]): void {
  const width = [30, ...header.map((h) => Math.max(14, h.length + 2))]
  console.log(`\n${title}`)
  console.log(['metric', ...header].map((h, i) => h.padEnd(width[i]!)).join(''))
  console.log('-'.repeat(width.reduce((s, w) => s + w, 0)))
  for (const row of body) console.log(row.map((c, i) => c.padEnd(width[i]!)).join(''))
}

async function main(): Promise<void> {
  // `pnpm eval:agreement` runs from apps/api; every path below is from the repo root.
  process.chdir(fileURLToPath(new URL('..', import.meta.url)))
  loadEnv()
  const serviceKey = process.env.SUPABASE_SERVICE_KEY
  if (!serviceKey) throw new Error('SUPABASE_SERVICE_KEY is not set (root .env)')
  // getCorpus only selects; the service key reads the reference tables without a user.
  const corpus = await getCorpus(serviceKey)
  const vectors = corpus.dataset.vectors
  const find = slugIndex(corpus)
  console.log(`corpus: ${vectors.length} perfumes (as /api/similarity serves them)`)

  const golden = resolveGolden(corpus, find)
  const goldenTotal = golden.found.length + golden.missing.length
  console.log(`golden: ${golden.found.length} of ${goldenTotal} pairs in the corpus`)
  for (const m of golden.missing) console.log(`  not in corpus: ${m}`)

  const names = VARIANTS.map((v) => v.name)
  const g = VARIANTS.map((v) => goldenMetrics(golden.found, vectors, v))
  table('golden set (rank = mean of a→b and b→a; lower is closer)', names, [
    ['pairwise label agreement', ...g.map((m) => f3(m.agreement))],
    ...LABELS.flatMap((label): [string, ...string[]][] => [
      [`${label} n`, ...g.map((m) => String(m.ranksOf(label).length))],
      [`${label} median rank`, ...g.map((m) => f1(median(m.ranksOf(label))))],
      [`${label} % in top-10`, ...g.map((m) => pct(topTenShare(m.ranksOf(label))))],
    ]),
  ])
  console.log('\nper pair (live variant):')
  for (const r of g[0]!.rows) {
    const rank = f1(r.rank).padStart(6)
    console.log(`  ${r.label.padEnd(12)} rank ${rank}  score ${f3(r.score)}  ${r.title}`)
  }

  if (!existsSync(SCENTO)) {
    console.log(`\n${SCENTO} not found: run \`pnpm catalog:scento\` for the Scento numbers.`)
    return
  }
  const s = VARIANTS.map((v) => scentoMetrics(corpus, find, v))
  table("Scento neighbours (their list's perfumes, ranked in ours)", names, [
    ['anchors with in-corpus nb', ...s.map((m) => String(m.anchors))],
    ['neighbour ranks', ...s.map((m) => String(m.hits))],
    ['mean rank', ...s.map((m) => f1(m.meanRank))],
    ['median rank', ...s.map((m) => f1(m.medianRank))],
    ['% in our top-10', ...s.map((m) => pct(m.top10))],
  ])
}

await main()
