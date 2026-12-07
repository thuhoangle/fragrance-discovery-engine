#!/usr/bin/env node
/**
 * M1-e: validate the @fde/domain similarity engine's ranking against Scento's
 * own "neighbours" (similar-scent) data, over the real curated 53-perfume
 * corpus (data/scento/seed.jsonl) — in TWO passes:
 *
 *   baseline  accords = []                    (notes + family only — M1-d result)
 *   accords   accords derived from notes via  (notes + family + derived accords; the
 *             NOTE_ACCORD_MAP in domain          accords(0.4) + dims(0.15) components
 *                                               activate instead of staying neutral)
 *
 *   ./apps/api/node_modules/.bin/tsx scripts/eval-scento.ts
 *   (domain's internal imports are extensionless, so plain `node --experimental-strip-types`
 *   cannot resolve them — run through tsx, available in the api package)
 *
 * This is a MEASUREMENT harness, not an optimization pass. It never touches
 * similarity.ts / features.ts math or weights — if numbers are weak we report
 * hypotheses, we do not tune.
 *
 * HONEST LIMITATION (by design, not a bug): Scento's harvested data carries no
 * accords (only notes + a display family). The baseline pass therefore collapses
 * the accords (0.4) and dims (0.15) components to neutral 0.5, measuring NOTES +
 * FAMILY only. The accords pass derives accords from the cured note->accord map
 * so those components activate. The family component (0.15) is post-set from
 * `pigmentFor(row.family)` (vocab.ts), because buildFeatures derives family
 * purely from accords.
 *
 * Note canonicalization: note names are ALWAYS run through `normalizeNote` and
 * stored as canonical keys (e.g. 'rose' not 'Turkish Rose') so the notes
 * component actually overlaps across provenance variants. A flat note list
 * (pyramid == null) is placed in the 'middle' layer: flat lists carry no
 * position info, and middle is the frontier (0.8) of the scent — closer to a
 * perfumed whole than top (fleeting) or base (dry-down) alone; the rejected
 * alternative was one raw flat bucket that a positioned model would over-weight
 * as a pseudo-base.
 */
import { readFileSync } from 'node:fs'
import type { Perfume } from '../packages/domain/src/types.ts'
import { buildFeatures } from '../packages/domain/src/features.ts'
import { rankSimilar } from '../packages/domain/src/rank.ts'
import { pigmentFor } from '../packages/domain/src/vocab.ts'
import { normalizeNote } from '../packages/domain/src/normalize.ts'
import { accordsForNotes } from '../packages/domain/src/accords.ts'

interface Neighbour {
  slug: string | null
  name: string | null
  house: string | null
  shared: string[]
}

interface Raw {
  slug: string
  name: string
  house: string | null
  family: string | null
  pyramid: { top?: string[]; heart?: string[]; base?: string[] } | null
  notes: string[]
  neighbours: Neighbour[]
}

/** Canonical (!) note keys, deduped — the engine's note-key space. */
function canonNotes(raw: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const n of raw) {
    const k = normalizeNote(n)
    if (k && !seen.has(k)) { seen.add(k); out.push(k) }
  }
  return out
}

function loadPerfumes(rows: Raw[], deriveAccords: boolean): Perfume[] {
  return rows.map((r): Perfume => {
    let notes: Perfume['notes']
    if (r.pyramid) {
      notes = {
        top: canonNotes(r.pyramid.top ?? []),
        middle: canonNotes(r.pyramid.heart ?? []), // Scento "heart" == our "middle"
        base: canonNotes(r.pyramid.base ?? []),
      }
    } else {
      // flat list: no position info -> put (canonicalized) notes in 'middle'
      notes = { top: [], middle: canonNotes(r.notes ?? []), base: [] }
    }
    const accords = deriveAccords
      ? accordsForNotes([...notes.top, ...notes.middle, ...notes.base])
      : []
    return { id: r.slug, brand: r.house ?? '', name: r.name, notes, accords }
  })
}

function noteSet(notes: Perfume['notes']): Set<string> {
  return new Set([...notes.top, ...notes.middle, ...notes.base])
}

/** Canonical note-set of a Scento neighbour (its `shared` evidence array). */
function neighbourNoteSet(nb: Neighbour): Set<string> {
  const s = new Set<string>()
  for (const n of nb.shared) { const k = normalizeNote(n); if (k) s.add(k) }
  return s
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

function mean(xs: number[]): number | null {
  if (!xs.length) return null
  return xs.reduce((s, x) => s + x, 0) / xs.length
}

function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

/** One eval pass. Returns aggregates. */
function runPass(rows: Raw[], deriveAccords: boolean) {
  const perfumes = loadPerfumes(rows, deriveAccords)
  const dataset = buildFeatures(perfumes)

  let unmapped = 0
  perfumes.forEach((p, i) => {
    const pigment = pigmentFor(rows[i].family)
    if (pigment) dataset.vectors[i].family = pigment
    else unmapped++
  })

  const byId = new Map(perfumes.map((p) => [p.id, p]))
  const byName = new Map<string, string>()
  for (const p of perfumes) {
    const k = normalizeNote(p.name)
    if (p.brand) {
      const hk = `${normalizeNote(p.brand)} ${k}`
      if (!byName.has(hk)) byName.set(hk, p.id)
    }
    if (!byName.has(k)) byName.set(k, p.id)
  }

  /** Resolve a Scento neighbour to our in-corpus perfume (slug, then house+name, then name). */
  function resolve(nb: Neighbour): string | null {
    if (nb.slug && byId.has(nb.slug)) return nb.slug
    if (nb.name) {
      const name = normalizeNote(nb.name)
      if (nb.house) {
        const hk = `${normalizeNote(nb.house)} ${name}`
        if (byName.has(hk)) return byName.get(hk)!
      }
      if (byName.has(name)) return byName.get(name)!
    }
    return null
  }

  const top1Jacs: number[] = []
  const top5Jacs: number[] = []
  const ranks: number[] = []
  let zeroOverlapNonEmpty = 0

  for (const anchor of perfumes) {
    const row = rows[perfumes.indexOf(anchor)]
    const ranked = rankSimilar(anchor.id, perfumes, undefined, dataset)

    // a) within-corpus neighbours -> their ranks in our ranking
    for (const nb of row.neighbours) {
      const id = resolve(nb)
      if (!id) continue
      const rank = ranked.findIndex((r) => r.perfume.id === id) + 1
      if (rank > 0) ranks.push(rank)
    }

    // b) our top-1 vs their top-1, note-overlap Jaccard
    const nb1 = row.neighbours[0]
    if (nb1) {
      const n1 = neighbourNoteSet(nb1)
      if (n1.size > 0) {
        const j = jaccard(noteSet(ranked[0].perfume.notes), n1)
        top1Jacs.push(j)
        if (j === 0) zeroOverlapNonEmpty++
      }
    }

    // c) our top-5 vs their top-5 neighbours, mean best overlap
    const theirSets = row.neighbours.slice(0, 5).map(neighbourNoteSet).filter((s) => s.size > 0)
    const ourTop5 = ranked.slice(0, 5)
    if (theirSets.length && ourTop5.length) {
      const bests = ourTop5.map((r) =>
        Math.max(...theirSets.map((s) => jaccard(noteSet(r.perfume.notes), s))),
      )
      const m = mean(bests)
      if (m !== null) top5Jacs.push(m)
    }
  }

  // per-anchor top-10 hit rate for anchors that HAVE in-corpus neighbours
  const hitRates: number[] = []
  for (const anchor of perfumes) {
    const row = rows[perfumes.indexOf(anchor)]
    const ranked = rankSimilar(anchor.id, perfumes, undefined, dataset)
    const inc: number[] = []
    for (const nb of row.neighbours) {
      const id = resolve(nb)
      if (!id) continue
      const rank = ranked.findIndex((r) => r.perfume.id === id) + 1
      if (rank > 0) inc.push(rank)
    }
    if (inc.length) hitRates.push(inc.filter((rk) => rk <= 10).length / inc.length)
  }

  const pctTop10 = ranks.length ? (ranks.filter((rk) => rk <= 10).length / ranks.length) * 100 : null

  return {
    anchorsWithK: hitRates.length,
    rankHits: ranks.length,
    meanRank: mean(ranks),
    medianRank: median(ranks),
    pctTop10,
    top10HitRate: mean(hitRates),
    meanTop1: mean(top1Jacs),
    meanTop5: mean(top5Jacs),
    zeroOverlap: zeroOverlapNonEmpty,
    meanAccords: mean(perfumes.map((p) => p.accords.length)),
    unmapped,
  }
}

function fmt(x: number | null, digits = 3): string {
  return x === null ? 'n/a' : x.toFixed(digits)
}

function main() {
  const rows: Raw[] = readFileSync('data/scento/seed.jsonl', 'utf8')
    .trim().split('\n').map((l) => JSON.parse(l))

  const base = runPass(rows, false)
  const acc = runPass(rows, true)

  console.log(`corpus: ${rows.length} perfumes (${rows.filter((r) => r.pyramid).length} pyramid, ${rows.filter((r) => !r.pyramid).length} flat->middle)`)
  console.log('')
  console.log('metric (vs Scento neighbours)'.padEnd(30), 'baseline', ' accords')
  console.log('-'.repeat(62))
  const row = (label: string, b: number | null, a: number | null, f = fmt) =>
    console.log(`  ${label.padEnd(28)} ${f(b).padStart(9)}  ${f(a).padStart(9)}`)
  row('anchors with in-corpus nb', base.anchorsWithK, acc.anchorsWithK, (x) => String(x ?? ''))
  row('in-corpus rank hits', base.rankHits, acc.rankHits, (x) => String(x ?? ''))
  row('mean rank', base.meanRank, acc.meanRank)
  row('median rank', base.medianRank, acc.medianRank, (x) => String(x ?? ''))
  row('% in our top-10', base.pctTop10, acc.pctTop10, (x) => `${x.toFixed(0)}%`)
  row('per-anchor top-10 hit rate', base.top10HitRate, acc.top10HitRate)
  row('mean top-1 Jaccard', base.meanTop1, acc.meanTop1)
  row('mean top-5 best Jaccard', base.meanTop5, acc.meanTop5)
  row('ZERO-overlap top-1 anchors', base.zeroOverlap, acc.zeroOverlap, (x) => String(x ?? ''))
  row('mean accords per perfume', base.meanAccords, acc.meanAccords, (x) => x.toFixed(1))
  console.log('')
  console.log('baseline = M1-d result (notes+family only). accords = derived note->accord map active.')
  console.log('LEGEND: higher % top-10 / median rank 1 = better; lower ZERO-overlap = fewer misses.')
}

main()
