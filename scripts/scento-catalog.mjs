#!/usr/bin/env node
/**
 * Full-catalog Scento harvest (M1-g): enumerate EVERY perfume via the free
 * Scento Perfume API (https://www.scento.com/api/perfume/v1, no key, read-only)
 * and write the full corpus as data/scento/seed.jsonl (gitignored — regenerable).
 *
 *   node scripts/scento-catalog.mjs --scan-only   # enumerate slugs only, print count + family histogram, NO portraits
 *   node scripts/scento-catalog.mjs               # full: every portrait + neighbours → seed.jsonl
 *   node scripts/scento-catalog.mjs --limit 200   # (dev) only first N distinct slugs
 *
 * Enumeration: the PUBLIC catalogue is bounded by the site sitemap, not the
 * search API — `/search?q=<letter>&kind=perfume` only indexes ~735 perfumes
 * even though family `detail.perfumes` counts sum to 1623 (internal DB, no
 * member list exposed; `detail.exemplars` is just 5/family). Ground truth for
 * public perfume pages is `https://www.scento.com/sitemap/perfume-database.xml`
 * (828 unique slugs today; slugs are the last path segment of each /perfumes/ URL).
 * Fallback to the letter-scan if the sitemap fetch fails.
 *
 * Attribution (Scento dev FAQ): the dataset is NOT re-distributed (JSONL is
 * gitignored); each record keeps `scento_page`; cite "Scento Perfume API,
 * scento.com".
 */
import { writeFileSync } from 'node:fs'

const API = 'https://www.scento.com/api/perfume/v1'
const OUT = 'data/scento/seed.jsonl'
const SCAN_ONLY = process.argv.includes('--scan-only')
const limitArg = process.argv.find((a) => a.startsWith('--limit='))
const LIMIT = limitArg ? Number(limitArg.split('=')[1]) : Infinity

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('')
const SLEEP_MS = 120
const CONCURRENCY = 6

async function sleep(ms) { return new Promise((r) => setTimeout(r, ms)) }

let requests = 0
async function getJSON(path, retries = 4) {
  for (let attempt = 0; ; attempt++) {
    requests++
    try {
      const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json' } })
      if (res.status === 429 || (res.status >= 500 && attempt < retries)) {
        await sleep(400 * (attempt + 1))
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`)
      return await res.json()
    } catch (e) {
      if (attempt >= retries) throw e
      await sleep(400 * (attempt + 1))
    }
  }
}

/**
 * Slugs from the public sitemap (ground truth); falls back to letter-scan.
 *
 * The catalogue lives in the `products-*.xml` sitemap files (67 files today,
 * ~1714 unique /perfumes/ slugs — the "1,500+" the marketing quotes), NOT in
 * `perfume-database.xml` (a disjoint 828-slug namespace with different slug
 * strings for the same scents) and NOT in the search API (indexes ~735). Use
 * the sitemap INDEX to find every products-N.xml, then union their slugs.
 */
async function slugsFromSitemap() {
  const index = await (await fetch('https://www.scento.com/sitemap.xml')).text()
  const files = [...index.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((m) => m[1])
    .filter((u) => /\/products-\d+\.xml$/.test(u))
  if (!files.length) throw new Error('no products-*.xml sitemaps in index')
  process.stderr.write(`[enum] ${files.length} products-*.xml sitemaps\n`)
  const slugs = new Set()
  for (const f of files) {
    const body = await (await fetch(f)).text()
    for (const m of body.matchAll(/<loc>(.*?)<\/loc>/g)) {
      const u = m[1]
      if (u.includes('/perfumes/')) {
        const slug = u.split('/perfumes/').pop().replace(/\/$/, '')
        if (slug) slugs.add(slug)
      }
    }
  }
  if (!slugs.size) throw new Error('sitemap parse yielded zero slugs')
  return slugs
}

async function scanLetter(letter) {
  const found = new Map() // slug -> {slug,name,house,family}
  let continuation = null
  let pages = 0
  do {
    const q = continuation
      ? `/search?q=${letter}&kind=perfume&continuation=${encodeURIComponent(continuation)}`
      : `/search?q=${letter}&kind=perfume`
    const res = await getJSON(q)
    const d = res.detail ?? {}
    for (const m of d.matches ?? []) {
      if (m.kind !== 'perfume') continue
      const slug = (m.page ?? '').split('/').pop()
      if (slug && !found.has(slug)) found.set(slug, { slug, name: m.name, house: m.house, family: m.family })
    }
    continuation = res.continuation ?? null
    pages++
    if (pages > 200) throw new Error(`/search q=${letter} runaway pagination`)
  } while (continuation)
  return found
}

async function main() {
  // ---- pass 0: family meta ----
  const famRes = await getJSON('/families')
  const families = new Map()
  for (const f of famRes.detail?.families ?? []) families.set(f.id, f.name)

  // ---- pass 1: enumeration. sitemap = ground truth; letter-scan = fallback ----
  let bySlug = new Map()
  let source = 'sitemap'
  try {
    const sitemapSlugs = await slugsFromSitemap()
    for (const s of sitemapSlugs) bySlug.set(s, { slug: s })
    console.log(`enumeration source: sitemap (${bySlug.size} unique slugs)`)
  } catch (e) {
    source = 'letter-scan'
    console.warn(`sitemap failed (${e.message}) — falling back to letter-scan`)
    for (const letter of LETTERS) {
      const found = await scanLetter(letter)
      for (const [slug, rec] of found) {
        if (!bySlug.has(slug)) bySlug.set(slug, rec)
      }
      process.stderr.write(`[scan] q=${letter}: +${found.size} (unique so far: ${bySlug.size})\n`)
      await sleep(SLEEP_MS)
    }
  }

  const slugs = [...bySlug.values()]
  const famHist = {}
  for (const r of slugs) famHist[r.family ?? '(none)'] = (famHist[r.family ?? '(none)'] ?? 0) + 1
  console.log(`ENUM done: ${requests} requests, ${slugs.length} distinct perfumes (source=${source})`)
  if (source === 'letter-scan') {
    console.log('family histogram:', JSON.stringify(Object.entries(famHist).sort((a, b) => b[1] - a[1]), null, 0))
  }
  console.log('sample:', JSON.stringify(slugs.slice(0, 3)))

  if (SCAN_ONLY) { console.log('scan-only — no portraits fetched. seed.jsonl untouched.'); return }

  // ---- pass 2: portraits + neighbours for every distinct slug ----
  const target = slugs.slice(0, LIMIT)
  const rows = []
  let done = 0
  let failed = 0
  let skipped = 0
  const queue = [...target]
  async function worker() {
  while (queue.length) {
    const rec = queue.shift()
    try {
      const p = await getJSON(`/perfumes/${rec.slug}`)
      const detail = p.detail ?? {}
      // NOT-FOUND guard: slate pages exist in the products sitemap that the
      // API does not serve — detail = {query, found, suggestions}. Skip them.
      if (!detail.name && (detail.found === false || detail.suggestions || (Object.keys(detail).length <= 3))) {
        skipped++
        process.stderr.write(`[skip] ${rec.slug} (no API portrait)\n`)
        done++
        if (done % 100 === 0) process.stderr.write(`[portrait] ${done}/${target.length} (failed ${failed}, skipped ${skipped})\n`)
        await sleep(SLEEP_MS)
        continue
      }
      let neighbours = []
        try {
          const nb = await getJSON(`/perfumes/${rec.slug}/neighbours`)
          const d = nb.detail ?? {}
          neighbours = d.neighbours ?? []
          if (d.total != null) neighbours = neighbours.map((n) => ({ ...n, _total: d.total }))
        } catch { /* neighbours optional — keep [] */}
        rows.push({
          slug: rec.slug,
          name: detail.name ?? rec.name,
          house: detail.house ?? rec.house ?? null,
          concentration: detail.concentration ?? null,
          family: detail.family ?? rec.family ?? null,
          pyramid: detail.pyramid ?? null,
          notes: detail.notes ?? [],
          character: detail.character ?? null,
          character_words: detail.character_words ?? [],
          wears: detail.wears ?? null,
          signature_materials: detail.signature_materials ?? [],
          scento_page: `https://www.scento.com/perfumes/${rec.slug}`,
          neighbours: neighbours.map((n) => ({
            slug: null,
            name: n.name ?? null,
            house: n.house ?? null,
            shared: n.shared ?? [],
            _total: n._total,
          })),
        })
      } catch (e) {
        failed++
        process.stderr.write(`[fail] ${rec.slug}: ${e.message}\n`)
      }
      done++
      if (done % 100 === 0) process.stderr.write(`[portrait] ${done}/${target.length} (failed ${failed})\n`)
      await sleep(SLEEP_MS)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  const withNotes = rows.filter((r) => (r.pyramid?.top?.length ?? 0) + (r.pyramid?.heart?.length ?? 0) + (r.pyramid?.base?.length ?? 0) + r.notes.length > 0).length
  writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  console.log(`WROTE ${OUT}: ${rows.length} perfumes (${failed} failed, ${done} fetched, ${withNotes} with notes)`)
}

main().catch((e) => { console.error('FATAL:', e.message); process.exit(1) })
