import { createClient } from '@supabase/supabase-js'
import {
  buildFeatures,
  buildNameIndex,
  dedupeNotes,
  FAMILIES,
  normalizeNote,
  queryVocab,
  type Dataset,
  type FeatureVector,
  type NameIndex,
  type NoteLayer,
  type Perfume,
  type PigmentFamily,
  type QueryVocab,
} from '@fde/domain'

export type NotePosition = NoteLayer | 'unspecified'

/** One `fragrances` row with its embedded brand, family, notes and accords. */
export interface FragranceRow {
  slug: string
  name: string
  concentration: string | null
  release_year: number | null
  brands: { name: string } | null
  families: { name: string } | null
  fragrance_notes: { position: NotePosition; notes: { name: string } | null }[]
  fragrance_accords: { strength: number | null; accords: { name: string } | null }[]
}

export interface PerfumeDetail {
  slug: string
  name: string
  brand: string
  concentration: string | null
  releaseYear: number | null
  family: PigmentFamily | null
  /** display note names per position, as stored */
  notes: Record<NotePosition, string[]>
  /** strongest first */
  accords: { name: string; strength: number | null }[]
}

export interface Corpus {
  dataset: Dataset
  vectorBySlug: Map<string, FeatureVector>
  detailBySlug: Map<string, PerfumeDetail>
  nameIndex: NameIndex
  vocab: QueryVocab
  /** slugs left out because they carry no notes and no accords */
  skipped: string[]
}

export const FRAGRANCE_SELECT =
  'slug,name,concentration,release_year,brands(name),families(name),' +
  'fragrance_notes(position,notes(name)),fragrance_accords(strength,accords(name))'

const PIGMENT_BY_LABEL = new Map<string, PigmentFamily>(FAMILIES.map((f) => [f.label, f.id]))

function toDetail(row: FragranceRow): PerfumeDetail {
  const notes: Record<NotePosition, string[]> = { top: [], middle: [], base: [], unspecified: [] }
  for (const link of row.fragrance_notes) {
    if (link.notes) notes[link.position].push(link.notes.name)
  }
  const accords = row.fragrance_accords
    .flatMap((a) => (a.accords ? [{ name: a.accords.name, strength: a.strength }] : []))
    .sort((x, y) => (y.strength ?? 0) - (x.strength ?? 0))
  return {
    slug: row.slug,
    name: row.name,
    brand: row.brands?.name ?? '',
    concentration: row.concentration,
    releaseYear: row.release_year,
    family: (row.families && PIGMENT_BY_LABEL.get(row.families.name)) ?? null,
    notes,
    accords,
  }
}

function canonNotes(names: string[]): string[] {
  return dedupeNotes(names).map(normalizeNote)
}

/**
 * The engine's view of a perfume, built the way `scripts/eval-scento.ts` builds
 * it: canonical note keys, flat (`unspecified`) notes counted as middle, and
 * accords as presence only. Strengths stay in the detail; scoring ignores them.
 */
function toPerfume(detail: PerfumeDetail): Perfume {
  return {
    id: detail.slug,
    brand: detail.brand,
    name: detail.name,
    ...(detail.releaseYear !== null && { releaseYear: detail.releaseYear }),
    ...(detail.concentration !== null && { concentration: detail.concentration }),
    notes: {
      top: canonNotes(detail.notes.top),
      middle: canonNotes([...detail.notes.middle, ...detail.notes.unspecified]),
      base: canonNotes(detail.notes.base),
    },
    accords: detail.accords.map((a) => a.name),
  }
}

/** Map DB rows to feature vectors. Pure: no I/O, so it is unit-tested directly. */
export function toCorpus(rows: FragranceRow[]): Corpus {
  const details: PerfumeDetail[] = []
  const skipped: string[] = []
  for (const row of rows) {
    const detail = toDetail(row)
    const hasNotes = Object.values(detail.notes).some((list) => list.length > 0)
    if (hasNotes || detail.accords.length > 0) details.push(detail)
    else skipped.push(row.slug)
  }

  const dataset = buildFeatures(details.map(toPerfume))
  // buildFeatures guesses an accord token ('woody'), a different id space from the DB
  // pigments ('woods'). Use only the DB family; none scores as neutral, not a mismatch.
  dataset.vectors.forEach((vector, i) => {
    vector.family = details[i]?.family ?? undefined
  })

  return {
    dataset,
    vectorBySlug: new Map(dataset.vectors.map((v) => [v.perfume.id, v])),
    detailBySlug: new Map(details.map((d) => [d.slug, d])),
    nameIndex: buildNameIndex(
      details.map(({ slug, name, brand, family }) => ({ slug, name, brand, family })),
    ),
    vocab: queryVocab(dataset.vectors),
    skipped,
  }
}

const PAGE_SIZE = 500

/** Read every active fragrance, paging past PostgREST's max-rows cap. */
async function fetchRows(accessToken: string): Promise<FragranceRow[]> {
  const url = process.env.SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY
  if (!url || !anonKey) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are not set')

  // Reference tables are readable by `authenticated` only (see the RLS migration),
  // so the read runs as the caller. No service role on this path.
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const rows: FragranceRow[] = []
  let expected: number | null = null
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error, count } = await client
      .from('fragrances')
      .select(FRAGRANCE_SELECT, { count: 'exact' })
      .eq('status', 'active')
      .order('slug')
      .range(from, from + PAGE_SIZE - 1)
    if (error) {
      // Raw PostgREST text can describe the schema: log it here, keep it out of the 503 body.
      console.error(`fragrances page at ${from}: ${error.message}`)
      throw new Error(`supabase read failed at fragrances page ${from}`)
    }
    expected ??= count
    const page = (data ?? []) as unknown as FragranceRow[]
    rows.push(...page)
    if (page.length < PAGE_SIZE) break
  }
  if (expected !== null && rows.length !== expected) {
    throw new Error(`read ${rows.length} fragrances but the table reports ${expected}`)
  }
  if (rows.length === 0) {
    throw new Error('read 0 fragrances: the caller cannot see the reference tables')
  }
  return rows
}

let pending: Promise<Corpus> | null = null

/**
 * The corpus, loaded once per cold start. Reference rows are the same for every
 * authenticated user, so the first caller's token loads it for everyone.
 * Concurrent first requests share one load; a failed load is retried next call.
 */
export function getCorpus(accessToken: string): Promise<Corpus> {
  if (!pending) {
    pending = fetchRows(accessToken).then(toCorpus)
    pending.catch(() => {
      pending = null
    })
  }
  return pending
}
