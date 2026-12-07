#!/usr/bin/env node
/**
 * M1-d: validate the @fde/domain similarity engine's ranking against Scento's
 * own "neighbours" (similar-scent) data, over the real curated 53-perfume
 * corpus (data/scento/seed.jsonl).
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
 * accords (only notes + a display family). Because `Perfume.accords` is left
 * EMPTY here, the accords (0.4) and dims (0.15) components collapse to the
 * neutral 0.5 for every pair, so the eval measures NOTES + FAMILY
 * discrimination only. The family component (0.15) is made non-trivial by
 * post-setting each vector's family from `pigmentFor(row.family)` (vocab.ts),
 * because buildFeatures derives family purely from accords.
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
import { dedupeNotes, normalizeNote } from '../packages/domain/src/normalize.ts'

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

/** Like dedupeNotes but stores canonical keys (so `notes` keys = engine keys). */
function canonNotes(raw: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const n of raw) {
    const k = normalizeNote(n)
    if (k && !seen.has(k)) { seen.add(k); out.push(k) }
  }
  return out
}

function loadPerfumes(rows: Raw[]): Perfume[] {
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
    return { id: r.slug, brand: r.house ?? '', name: r.name, notes, accords: [] }
  })
}

function noteSetNoAccordSet(notes: Perfume['notes']): Set<string> {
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

function main() {
  const rows: Raw[] = readFileSync('data/scento/seed.jsonl', 'utf8')
    .trim().split('\n').map((l) => JSON.parse(l))

  const perfumes = loadPerfumes(rows)
  const dataset = buildFeatures(perfumes)

  // Post-set family from the Scento display family (accords-empty so buildFeatures left it unset).
  let unmapped = 0
  perfumes.forEach((p, i) => {
    const row = rows[i]
    const pigment = pigmentFor(row.family)
    if (pigment) dataset.vectors[i].family = pigment
    else unmapped++
  })

  const byId = new Map(perfumes.map((p) => [p.id, p]))
  const byName = new Map<string, string>()
  for (const p of perfumes) {
    const k = normalizeNote(p.name)
    if (p.brand) {
      // prefer (house-prefixed) when unique; fall back to bare-name later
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
        if (byName.has(hk) && rows.length) return byName.get(hk)!
      }
      if (byName.has(name)) return byName.get(name)!
    }
    return null
  }

  const lines: string[] = []
  const top1Jacs: number[] = []
  const top5Jacs: number[] = []
  const rankInfo: { anchor: string; ranks: number[] }[] = []
  let zeroOverlapNonEmpty = 0

  for (const anchor of perfumes) {
    const row = rows[perfumes.indexOf(anchor)]
    const ranked = rankSimilar(anchor.id, perfumes, undefined, dataset)
    const myNotes = noteSetNoAccordSet(anchor.notes)

    // a) within-corpus neighbours
    const inc: { id: string; rank: number }[] = []
    for (const nb of row.neighbours) {
      const id = resolve(nb)
      if (!id) continue
      const rank = ranked.findIndex((r) => r.perfume.id === id) + 1
      if (rank > 0) inc.push({ id, rank })
    }
    const ranks = inc.map((x) => x.rank)
    if (inc.length) rankInfo.push({ anchor: anchor.id, ranks })

    // b) our top-1 vs their top-1 (use neighbour's `shared` note-set)
    let top1J: number | null = null
    let zeroFlag: string | null = null
    const nb1 = row.neighbours[0]
    if (nb1) {
      const n1 = neighbourNoteSet(nb1)
      if (n1.size > 0) {
        const t1 = ranked[0]
        top1J = jaccard(noteSetNoAccordSet(t1.perfume.notes), n1)
        if (top1J === 0) { zeroOverlapNonEmpty++; zeroFlag = `(${t1.perfume.name} vs ${nb1.name})` }
      }
    }
    if (top1J !== null) top1Jacs.push(top1J)

    // c) our top-5 vs their top-5 neighbours, mean best overlap
    const theirTop5 = row.neighbours.slice(0, 5)
    const theirSets = theirTop5.map(neighbourNoteSet).filter((s) => s.size > 0)
    const ourTop5 = ranked.slice(0, 5)
    let top5J: number | null = null
    if (theirSets.length && ourTop5.length) {
      const bests = ourTop5.map((r) =>
        Math.max(...theirSets.map((s) => jaccard(noteSetNoAccordSet(r.perfume.notes), s))),
      )
      top5J = mean(bests)
      if (top5J !== null) top5Jacs.push(top5J)
    }

    lines.push(
      `${anchor.id.padEnd(42)} K=${String(inc.length)}  ` +
      `incRanks=${ranks.length ? '[' + ranks.join(',') + ']' : '-'.padEnd(10)}  ` +
      `J1=${top1J === null ? '-' : top1J.toFixed(3)}  ` +
      `J5=${top5J === null ? '-' : top5J.toFixed(3)}` +
      (zeroFlag ? `  ZERO-overlap ${zeroFlag}` : ''),
    )
  }

  // ---- report ----
  console.log(`corpus: ${perfumes.length} perfumes (${rows.filter((r) => r.pyramid).length} with pyramid, ${rows.filter((r) => !r.pyramid).length} flat->middle)`)
  console.log(`unmapped Scento families (no pigment): ${unmapped}`)
  console.log('')
  console.log('anchor'.padEnd(42), 'K  inCorpusRanks      J top1/top5 (vs Scento shared-note sets)')
  console.log('-'.repeat(110))
  for (const l of lines) console.log(l)
  console.log('')

  // aggregate
  const anchorsWithK = rankInfo.filter((r) => r.ranks.length > 0)
  const allRanks = rankInfo.flatMap((r) => r.ranks)
  const inTop10 = allRanks.filter((rk) => rk <= 10).length
  const meanRank = mean(allRanks)
  const medRank = allRanks.length ? [...allRanks].sort((a, b) => a - b)[Math.floor(allRanks.length / 2)] : null
  const mTop1 = mean(top1Jacs)
  const mTop5 = mean(top5Jacs)

  console.log('=== AGGREGATE ===')
  console.log(`total anchors:                 ${perfumes.length}`)
  console.log(`anchors with in-corpus nb (K>0): ${anchorsWithK.length}`)
  console.log(`  total in-corpus rank hits:  ${allRanks.length}`)
  console.log(`  mean rank of in-corpus nb:  ${meanRank === null ? 'n/a' : meanRank.toFixed(2)}`)
  console.log(`  median rank:                ${medRank === null ? 'n/a' : medRank}`)
  console.log(`  % in our top-10:            ${allRanks.length ? ((inTop10 / allRanks.length) * 100).toFixed(0) : 'n/a'}% (${inTop10}/${allRanks.length})`)
  console.log(`mean top-1 Jaccard (vs Scento top-1 shared-notes): ${mTop1 === null ? 'n/a' : mTop1.toFixed(3)}  (n=${top1Jacs.length})`)
  console.log(`mean top-5 best-overlap Jaccard:                  ${mTop5 === null ? 'n/a' : mTop5.toFixed(3)}  (n=${top5Jacs.length})`)
  const noShared = perfumes.length - top1Jacs.length
  console.log(`anchors with no non-empty top-1 nb (skipped): ${noShared}`)
  console.log(`DANGER: our top-1 shares ZERO notes with non-empty nb ${zeroOverlapNonEmpty}`)

  // case studies
  console.log('')
  console.log('=== CASE STUDIES (extremes) ===')
  const byJ = top1Jacs.map((j, i) => ({ j, anchor: perfumes[i].id })).sort((a, b) => a.j - b.j)
  for (const x of byJ.slice(0, 3)) console.log(`WORST J1 ${x.j.toFixed(3)}  ${x.anchor}`)
  for (const x of byJ.slice(-3).reverse()) console.log(`BEST J1  ${x.j.toFixed(3)}  ${x.anchor}`)
  const famous = ['santal-33-le-labo', 'baccarat-rouge-540-maison-francis-kurkdjian', 'aventus-creed']
  for (const f of famous) {
    const p = byId.get(f)
    if (!p) continue
    const row = rows[perfumes.indexOf(p)]
    const top1 = rankSimilar(f, perfumes, undefined, dataset)[0]
    const nb1 = row.neighbours[0]
    const j = nb1 ? jaccard(noteSetNoAccordSet(top1.perfume.notes), neighbourNoteSet(nb1)) : null
    console.log(`famous ${f}: our-top1=${top1.perfume.name}, Scento-top1=${nb1?.name ?? '-'}, J1=${j === null ? '-' : j.toFixed(3)}`)
  }
}

main()
