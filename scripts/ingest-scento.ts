#!/usr/bin/env node
/**
 * Ingest the harvested Scento seed (data/scento/seed.jsonl) into the Supabase
 * reference tables (M1). Uses the REAL domain vocab + note normalization, so the
 * DB gets exactly the canonical taxonomy and canonical notes the engine uses.
 *
 *   pnpm ingest:scento                             # dry run
 *   pnpm ingest:scento --write                    # upsert
 *
 * --write needs SUPABASE_URL + SUPABASE_SERVICE_KEY in the root .env (service
 * role: reference tables are read-only for normal users). Everything is
 * upsert (merge-duplicates) so re-running is idempotent.
 */
import { readFileSync, existsSync } from 'node:fs'
import { FAMILY_BY_ID, pigmentFor, type PigmentFamily } from '../packages/domain/src/vocab.ts'
import { dedupeNotes, normalizeNote } from '../packages/domain/src/normalize.ts'
import { accordStrengths } from '../packages/domain/src/accords.ts'
import { findCopies } from '../packages/domain/src/copies.ts'

type Position = 'top' | 'middle' | 'base' | 'unspecified'

const WRITE = process.argv.includes('--write')

const CONCENTRATION: Record<string, string> = {
  'eau de toilette': 'EDT',
  'eau de parfum': 'EDP',
  parfum: 'parfum',
  'extrait de parfum': 'extrait',
  extrait: 'extrait',
  'eau de cologne': 'cologne',
  cologne: 'cologne',
  elixir: 'elixir',
}

interface Raw {
  slug: string
  name: string
  house: string | null
  concentration: string | null
  family: string | null
  pyramid: { top?: string[]; heart?: string[]; base?: string[] } | null
  notes: string[]
  character: string | null
  character_words: string[]
  wears: unknown
  signature_materials: string[]
  scento_page: string | null
  neighbours: unknown[]
}

function readEnv(): { url: string; key: string } {
  const path = '.env'
  if (!existsSync(path)) throw new Error('no .env at repo root (needed for --write)')
  const env: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  const url = env.SUPABASE_URL
  const key = env.SUPABASE_SERVICE_KEY
  if (!url || !key) throw new Error('.env missing SUPABASE_URL or SUPABASE_SERVICE_KEY')
  return { url, key }
}

/** Positioned notes for a perfume: pyramid layer -> enum, flat list -> unspecified. */
function positionedNotes(r: Raw): { note: string; position: Position }[] {
  const out: { note: string; position: Position }[] = []
  if (r.pyramid) {
    const layers: [Position, string[] | undefined][] = [
      ['top', r.pyramid.top],
      ['middle', r.pyramid.heart], // Scento "heart" == our "middle"
      ['base', r.pyramid.base],
    ]
    for (const [position, list] of layers) {
      for (const n of dedupeNotes(list ?? [])) out.push({ note: n, position })
    }
  }
  if (out.length === 0) {
    for (const n of dedupeNotes(r.notes ?? [])) out.push({ note: n, position: 'unspecified' })
  }
  return out
}

async function main() {
  const rows: Raw[] = readFileSync('data/scento/seed.jsonl', 'utf8')
    .trim().split('\n').map((l) => JSON.parse(l))

  // ---- build the plan entirely from real data + real domain code ----
  const familyNames = new Set<string>()
  const brands = new Set<string>()
  // canonical note -> first display form + source variants (aliases)
  const noteCanon = new Map<string, { display: string; aliases: Set<string> }>()
  const canonOf = (raw: string): string => {
    const key = normalizeNote(raw)
    const e = noteCanon.get(key)
    if (!e) { noteCanon.set(key, { display: raw, aliases: new Set() }); return raw }
    if (e.display !== raw) e.aliases.add(raw)
    return e.display
  }
  const unknownConc = new Set<string>()
  const unmappedFamily: string[] = []
  const fragrances = []
  const links: { slug: string; note: string; position: Position }[] = []
  const accordNames = new Set<string>()
  const perfumeAccords: { slug: string; acc: ReadonlyArray<{ accord: string; strength: number }> }[] = []
  // Scento serves a flanker slug the parent's portrait; those rows are stored as `merged`.
  const mergedInto = findCopies(rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    house: r.house,
    notes: positionedNotes(r).map((n) => ({ name: n.note, position: n.position })),
  })))

  for (const r of rows) {
    const pigment: PigmentFamily | undefined = pigmentFor(r.family)
    if (!pigment) { unmappedFamily.push(`${r.name} (${r.family})`); }
    else { familyNames.add(FAMILY_BY_ID[pigment].label) }
    if (r.house) brands.add(r.house)

    const conc = r.concentration ? CONCENTRATION[normalizeNote(r.concentration)] ?? null : null
    if (r.concentration && !conc) unknownConc.add(r.concentration)

    const notes = positionedNotes(r)

    fragrances.push({
      slug: r.slug,
      name: r.name,
      house: r.house,
      concentration: conc,
      family: pigment ? FAMILY_BY_ID[pigment].label : null,
      mergedInto: mergedInto.get(r.slug) ?? null,
      extra: {
        source_page: r.scento_page,
        cite: 'Scento Perfume API, scento.com',
        character: r.character,
        character_words: r.character_words,
        wears: r.wears,
        signature_materials: r.signature_materials,
      },
    })
    for (const n of notes) links.push({ slug: r.slug, note: canonOf(n.note), position: n.position })

    // derived accords (M1-f): from ALL of the perfume's canonical notes, max-weight per accord
    const allLayer = [...(r.pyramid?.top ?? []), ...(r.pyramid?.heart ?? []), ...(r.pyramid?.base ?? [])]
    const src = allLayer.length ? allLayer : (r.notes ?? [])
    const acc = accordStrengths(src)
    for (const a of acc) accordNames.add(a.accord)
    perfumeAccords.push({ slug: r.slug, acc })
  }

  // ---- report ----
  const aliases = [...noteCanon.entries()].flatMap(([, e]) => [...e.aliases].map((a) => ({ alias: a, canonical: e.display })))
  const posCount: Record<string, number> = {}
  for (const l of links) posCount[l.position] = (posCount[l.position] ?? 0) + 1
  const dupSlugs = fragrances.length - new Set(fragrances.map((f) => f.slug)).size

  console.log(`mode: ${WRITE ? 'WRITE (upsert to Supabase)' : 'DRY RUN'}`)
  console.log(`perfumes: ${fragrances.length}  (duplicate slugs: ${dupSlugs})`)
  console.log(`portrait copies marked merged: ${mergedInto.size}  -> active: ${fragrances.length - mergedInto.size}`)
  console.log(`families (pigments): ${familyNames.size} -> ${[...familyNames].join(', ')}`)
  console.log(`brands: ${brands.size}`)
  console.log(`canonical notes: ${noteCanon.size}  (+${aliases.length} aliases: ${aliases.map((a) => `${a.alias}->${a.canonical}`).join(', ') || 'none'})`)
  console.log(`fragrance_notes links: ${links.length}  ${JSON.stringify(posCount)}`)
  console.log(`accords: ${accordNames.size} distinct -> ${perfumeAccords.reduce((n, p) => n + p.acc.length, 0)} fragrance_accords rows (method=derived_from_notes)`)
  console.log(`concentration null: ${fragrances.filter((f) => !f.concentration).length}  unknown: ${[...unknownConc].join(', ') || 'none'}`)
  if (unmappedFamily.length) console.log(`UNMAPPED families:`, unmappedFamily)
  if (dupSlugs) throw new Error('duplicate slugs — abort')

  if (!WRITE) {
    console.log('\nsample fragrance:', JSON.stringify(fragrances[0], null, 1))
    console.log('\nsample links:', JSON.stringify(links.slice(0, 6)))
    console.log('\nDry run OK. Re-run with --write to upsert.')
    return
  }

  // ---- write ----
  const { url, key } = readEnv()
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  }
  const post = async (path: string, body: unknown, onConflict?: string) => {
    const q = onConflict ? `?on_conflict=${onConflict}` : ''
    const res = await fetch(`${url}/rest/v1/${path}${q}`, {
      method: 'POST', headers, body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`)
  }
  const getAll = async (path: string, select = 'id,name') => {
    const res = await fetch(`${url}/rest/v1/${path}?select=${select}`, { headers })
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`)
    return (await res.json()) as { id: string; name: string; slug?: string }[]
  }

  await post('sources', [{ name: 'Scento Perfume API', kind: 'api', license: 'Attribution: cite + link per scento.com/developers' }], 'name')
  await post('families', [...familyNames].map((name) => ({ name })), 'name')
  await post('brands', [...brands].map((name) => ({ name })), 'name')
  await post('notes', [...noteCanon.values()].map((e) => ({ name: e.display })), 'name')
  await post('accords', [...accordNames].sort().map((name) => ({ name })), 'name')

  const familyId = new Map((await getAll('families')).map((f) => [f.name, f.id]))
  const brandId = new Map((await getAll('brands')).map((b) => [b.name, b.id]))
  const noteId = new Map((await getAll('notes')).map((n) => [n.name, n.id]))
  const sourceId = (await getAll('sources')).find((s) => s.name === 'Scento Perfume API')?.id

  if (aliases.length) {
    await post('note_aliases', aliases.map((a) => ({ note_id: noteId.get(a.canonical), alias: a.alias })), 'alias')
  }

  await post('fragrances', fragrances.map((f) => ({
    slug: f.slug,
    name: f.name,
    brand_id: f.house ? brandId.get(f.house) ?? null : null,
    concentration: f.concentration,
    primary_family_id: f.family ? familyId.get(f.family) ?? null : null,
    status: f.mergedInto ? 'merged' : 'active',
    first_source_id: sourceId,
    extra: f.mergedInto ? { ...f.extra, merged_into: f.mergedInto } : f.extra,
  })), 'slug')

  const fragId = new Map((await getAll('fragrances', 'id,slug')).map((f) => [f.slug as string, f.id]))
  await post('fragrance_notes', links.map((l) => ({
    fragrance_id: fragId.get(l.slug),
    note_id: noteId.get(l.note),
    position: l.position,
    source_id: sourceId,
    confidence: 0.8,
  })))

  const accordId = new Map((await getAll('accords')).map((a) => [a.name, a.id]))
  const faRows = perfumeAccords.flatMap((p) => {
    const fid = fragId.get(p.slug)
    return p.acc.map((a) => ({
      fragrance_id: fid,
      accord_id: accordId.get(a.accord),
      strength: a.strength,
      method: 'derived_from_notes',
      source_id: sourceId,
    }))
  })
  if (faRows.length) {
    await post('fragrance_accords', faRows, 'fragrance_id,accord_id,source_id')
  }

  console.log('\nWRITE done.')
}

main().catch((e) => { console.error('FATAL:', e.message); process.exit(1) })
