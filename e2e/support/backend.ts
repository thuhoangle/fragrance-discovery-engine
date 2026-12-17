import { test as base, expect, type Page, type Request, type Route } from '@playwright/test'
import {
  buildFeatures,
  buildNameIndex,
  parseQuery,
  queryVocab,
  runQuery,
  searchNames,
  tasteProfile,
  wearInsights,
  type FeatureVector,
  type ParsedQuery,
} from '@fde/domain'
import type { Database } from '@db/database'
import type { CorpusReviewApi } from '@/lib/api'
import type { AuthState } from '@/lib/auth'
import type { RatingRow } from '@/lib/ratings'
import type { WardrobeRow } from '@/lib/wardrobe'
import type { WearLogRow, WearRow } from '@/lib/wear-log-draft'
import { REVIEW } from './admin-fixtures'
import { CORPUS, FACETS, perfumesFor, similarFor, type CorpusPerfume } from './fixtures'
import { FAKE_SUPABASE_URL } from './env'
import { MAP, MAP_DETAILS } from './map-fixtures'

const FILTER_PARAMS = ['family', 'accord', 'note', 'concentration'] as const

type Tables = Database['public']['Tables']
type WardrobeDbRow = Tables['wardrobe_items']['Row']
type RatingDbRow = Tables['ratings']['Row']
type WearDbRow = Tables['wear_logs']['Row']
type SubmissionDbRow = Tables['fragrance_submissions']['Row']
type Session = NonNullable<AuthState['session']>

export interface RecordedRequest {
  method: string
  /** `rest/<table>`, `auth/<path>` or `api/<path>` */
  target: string
  params: URLSearchParams
  prefer: string | null
  body: unknown
}

interface Reply {
  status: number
  body?: unknown
}

const FAKE_REFRESH_TOKEN = 'e2e-refresh-token'
const ONE_YEAR_S = 365 * 24 * 3600
const NOT_FOUND: Reply = { status: 404, body: { code: 'PGRST205', message: 'no such route' } }
const UNAUTHORIZED: Reply = { status: 401, body: { error: 'unauthorized' } }
const API_NOT_FOUND: Reply = { status: 404, body: { error: 'not found' } }
const RLS_DENIED: Reply = { status: 401, body: { code: '42501', message: 'permission denied' } }
const FORBIDDEN: Reply = { status: 403, body: { error: 'forbidden', hint: 'admin only' } }

const base64url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')

/** supabase-js derives its storage key from the project URL's first host label. */
const PROJECT_REF = new URL(FAKE_SUPABASE_URL).hostname.split('.')[0]
export const SESSION_STORAGE_KEY = `sb-${PROJECT_REF}-auth-token`

function fakeSession(userId: string, email: string): Session {
  const expiresAt = Math.floor(Date.now() / 1000) + ONE_YEAR_S
  const claims = { sub: userId, email, role: 'authenticated', aud: 'authenticated', exp: expiresAt }
  return {
    access_token: `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(claims)}.e2e`,
    refresh_token: FAKE_REFRESH_TOKEN,
    token_type: 'bearer',
    expires_in: ONE_YEAR_S,
    expires_at: expiresAt,
    user: {
      id: userId,
      email,
      aud: 'authenticated',
      role: 'authenticated',
      app_metadata: { provider: 'email', role: 'member' },
      user_metadata: {},
      created_at: '2026-12-01T00:00:00.000Z',
    },
  }
}

/** `col=eq.value` filters; any other operator is a shape the mock does not know. */
function eqFilters(params: URLSearchParams): Map<string, string> | null {
  const filters = new Map<string, string>()
  for (const [key, value] of params) {
    if (['select', 'order', 'on_conflict', 'columns', 'offset', 'limit'].includes(key)) continue
    if (!value.startsWith('eq.')) return null
    filters.set(key, value.slice(3))
  }
  return filters
}

// The select strings the SPA's libs send; a change there must be mirrored here.
const WARDROBE_SELECT = 'id,status,created_at,fragrances(slug,name,brands(name),families(name))'
const RATINGS_SELECT = 'fragrance_id,score,updated_at,fragrances(slug)'
const SUBMISSIONS_SELECT = 'id,name,brand,base_notes,submitted_accords,status,created_at'

interface CorpusIndex {
  nameIndex: ReturnType<typeof buildNameIndex>
  vectors: ReadonlyMap<string, FeatureVector>
  vocab: ReturnType<typeof queryVocab>
}

const INDEXES = new WeakMap<readonly CorpusPerfume[], CorpusIndex>()

/** The name index, feature vectors and parser vocab the API would build over this corpus. */
function indexOf(corpus: readonly CorpusPerfume[]): CorpusIndex {
  const cached = INDEXES.get(corpus)
  if (cached) return cached
  const nameIndex = buildNameIndex(
    corpus.map(({ api }) => ({
      slug: api.slug,
      name: api.name,
      brand: api.brand,
      family: api.family,
    })),
  )
  const vectors: ReadonlyMap<string, FeatureVector> = new Map(
    buildFeatures(
      corpus.map(({ api }) => ({
        id: api.slug,
        brand: api.brand,
        name: api.name,
        notes: {
          top: api.notes.top,
          middle: [...api.notes.middle, ...api.notes.unspecified],
          base: api.notes.base,
        },
        accords: api.accords.map((a) => a.name),
      })),
    ).vectors.map((v, i) => {
      // As the API does: the DB pigment, not the accord-derived guess.
      const family = corpus[i]?.api.family
      return [v.perfume.id, { ...v, family: family ?? undefined }]
    }),
  )
  const index = { nameIndex, vectors, vocab: queryVocab([...vectors.values()]) }
  INDEXES.set(corpus, index)
  return index
}

/** `max_rows` in supabase/config.jsonc: PostgREST never answers more per request. */
const MAX_ROWS = 1000

const wantsRows = (prefer: string | null) => prefer?.includes('return=representation') ?? false

/**
 * An in-memory stand-in for the Supabase REST + auth endpoints and the Hono API,
 * one per test. It answers only the request shapes the SPA sends today; anything
 * else is recorded in `unhandled` and fails the test at teardown.
 */
export class MockBackend {
  readonly userId = '00000000-0000-4000-8000-0000000000e2'
  readonly email = 'e2e@example.test'
  readonly session = fakeSession(this.userId, this.email)
  private readonly index: CorpusIndex

  constructor(private readonly corpus: readonly CorpusPerfume[] = CORPUS) {
    this.index = indexOf(corpus)
  }

  wardrobe: WardrobeDbRow[] = []
  ratings: RatingDbRow[] = []
  wearLogs: WearDbRow[] = []
  submissions: SubmissionDbRow[] = []
  review: CorpusReviewApi = REVIEW

  readonly requests: RecordedRequest[] = []
  readonly unhandled: string[] = []
  private readonly failures = new Set<string>()
  private clock = Date.parse('2026-12-01T09:00:00.000Z')

  /** Answer every `method target` request (e.g. `GET rest/wardrobe_items`) with a 500. */
  fail(method: string, target: string): void {
    this.failures.add(`${method} ${target}`)
  }

  writes(target?: string): RecordedRequest[] {
    return this.requests.filter(
      (r) => r.method !== 'GET' && r.target.startsWith('rest/') && (!target || r.target === target),
    )
  }

  seedWardrobe(perfume: CorpusPerfume, status: WardrobeDbRow['status']): void {
    this.wardrobe.push({
      id: crypto.randomUUID(),
      user_id: this.userId,
      fragrance_id: perfume.id,
      status,
      acquired_on: null,
      created_at: this.tick(),
    })
  }

  seedWear(perfume: CorpusPerfume, season: string | null, occasion: string | null): void {
    const createdAt = this.tick()
    this.wearLogs.push({
      id: crypto.randomUUID(),
      user_id: this.userId,
      fragrance_id: perfume.id,
      worn_at: createdAt,
      created_at: createdAt,
      temp_c: null,
      season,
      occasion,
      sprays: null,
      longevity_hours: null,
      projection: null,
      rating: null,
      notes: null,
    })
  }

  seedRating(perfume: CorpusPerfume, score: number): void {
    this.ratings.push({
      user_id: this.userId,
      fragrance_id: perfume.id,
      score,
      perceived_tags: [],
      updated_at: this.tick(),
    })
  }

  /** Stamp the admin role into the session's app_metadata; call before `signIn`. */
  makeAdmin(): void {
    this.session.user.app_metadata['role'] = 'admin'
  }

  private get isAdmin(): boolean {
    return this.session.user.app_metadata['role'] === 'admin'
  }

  seedSubmission(over: Partial<SubmissionDbRow> & { name: string }): SubmissionDbRow {
    const row: SubmissionDbRow = {
      id: crypto.randomUUID(),
      user_id: '00000000-0000-4000-8000-0000000000f1',
      brand: null,
      base_notes: [],
      submitted_accords: [],
      status: 'pending',
      created_at: this.tick(),
      ...over,
    }
    this.submissions.push(row)
    return row
  }

  async signIn(page: Page): Promise<void> {
    await page.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      [SESSION_STORAGE_KEY, JSON.stringify(this.session)] as const,
    )
  }

  async install(page: Page): Promise<void> {
    // Registered first, so it only sees what the specific routes below fall through.
    await page.route(
      (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
      (route) => this.offline(route),
    )
    await page.route(`${FAKE_SUPABASE_URL}/**`, (route) => this.handle(route, 'supabase'))
    await page.route(
      (url) => url.pathname.startsWith('/api/'),
      (route) => this.handle(route, 'api'),
    )
  }

  private async offline(route: Route): Promise<void> {
    const url = new URL(route.request().url())
    if (url.hostname.startsWith('fonts.g')) {
      await route.fulfill({ status: 200, contentType: 'text/css', body: '' })
      return
    }
    this.unhandled.push(`${route.request().method()} ${url.href}`)
    await route.abort('blockedbyclient')
  }

  private async handle(route: Route, side: 'supabase' | 'api'): Promise<void> {
    const request = route.request()
    const url = new URL(request.url())
    const target =
      side === 'api' ? url.pathname.slice(1) : url.pathname.replace(/^\/(\w+)\/v1\//, '$1/')
    const recorded: RecordedRequest = {
      method: request.method(),
      target,
      params: url.searchParams,
      prefer: request.headers()['prefer'] ?? null,
      body: request.postData() ? request.postDataJSON() : null,
    }
    this.requests.push(recorded)
    const reply = this.failures.has(`${recorded.method} ${target}`)
      ? { status: 500, body: { code: 'XX000', message: 'e2e: injected failure' } }
      : this.reply(recorded, this.isSignedIn(request))
    if (reply === NOT_FOUND) this.unhandled.push(`${recorded.method} ${url.href}`)
    await route.fulfill({
      status: reply.status,
      contentType: 'application/json',
      body: reply.body === undefined ? '' : JSON.stringify(reply.body),
    })
  }

  private isSignedIn(request: Request): boolean {
    return request.headers()['authorization'] === `Bearer ${this.session.access_token}`
  }

  private reply(req: RecordedRequest, signedIn: boolean): Reply {
    const [kind, ...rest] = req.target.split('/')
    const name = rest.join('/')
    if (kind === 'api') return signedIn ? this.api(req, name) : UNAUTHORIZED
    if (kind === 'auth') return this.auth(req, name, signedIn)
    if (kind !== 'rest') return NOT_FOUND
    // RLS: without the user's JWT every user table reads as empty and rejects writes.
    if (!signedIn && name !== 'fragrances') {
      return req.method === 'GET' ? { status: 200, body: [] } : RLS_DENIED
    }
    const filters = eqFilters(req.params)
    if (!filters) return NOT_FOUND
    switch (name) {
      case 'fragrances':
        return this.fragrances(req, filters)
      case 'wardrobe_items':
        return this.wardrobeItems(req, filters)
      case 'ratings':
        return this.ratingRows(req, filters)
      case 'wear_logs':
        return this.wearLogRows(req, filters)
      case 'fragrance_submissions':
        return this.submissionRows(req, filters)
      default:
        return NOT_FOUND
    }
  }

  private api(req: RecordedRequest, path: string): Reply {
    if (req.method === 'POST' && path === 'profile') return this.profile(req)
    if (req.method === 'POST' && path === 'insights') return this.insights(req)
    if (req.method === 'POST' && path === 'search') return this.discover(req)
    if (req.method !== 'GET') return NOT_FOUND
    if (path === 'admin/review') return this.isAdmin ? { status: 200, body: this.review } : FORBIDDEN
    if (path === 'similarity/facets') return { status: 200, body: FACETS }
    if (path === 'similarity') {
      const filter = Object.fromEntries(
        FILTER_PARAMS.flatMap((key) => {
          const value = req.params.get(key)
          return value ? [[key, value]] : []
        }),
      )
      return { status: 200, body: similarFor(req.params.get('base') ?? '', filter) }
    }
    if (path === 'map') return { status: 200, body: MAP }
    if (path === 'search/names') return this.nameSearch(req)
    if (path === 'search/parse') {
      const { vocab, nameIndex } = this.index
      return { status: 200, body: parseQuery(req.params.get('q') ?? '', vocab, nameIndex) }
    }
    if (path === 'perfumes') {
      const slugs = (req.params.get('slugs') ?? '').split(',').filter(Boolean)
      return { status: 200, body: perfumesFor(slugs, this.corpus) }
    }
    const slug = decodeURIComponent(path.replace(/^perfumes\//, ''))
    const mapDetail = MAP_DETAILS.find((p) => p.slug === slug)
    if (mapDetail) return { status: 200, body: mapDetail }
    const perfume = this.corpus.find((p) => p.api.slug === slug)
    return perfume ? { status: 200, body: perfume.api } : API_NOT_FOUND
  }

  /** The domain name search over the fixture corpus, shaped like `GET /api/search/names`. */
  private nameSearch(req: RecordedRequest): Reply {
    const family = req.params.get('family') ?? undefined
    const limit = Number(req.params.get('limit') ?? '10')
    const search = searchNames(this.index.nameIndex, req.params.get('q') ?? '', {
      limit,
      ...(family && { family }),
    })
    const summaries = perfumesFor(
      search.matches.map((m) => m.slug),
      this.corpus,
    ).perfumes
    const results = search.matches.flatMap(({ slug, score }) => {
      const summary = summaries.find((p) => p.slug === slug)
      return summary ? [{ ...summary, score }] : []
    })
    return { status: 200, body: { results, total: search.total, confident: search.confident } }
  }

  /** The domain query engine over the fixture corpus, shaped like `POST /api/search`. */
  private discover(req: RecordedRequest): Reply {
    const result = runQuery(req.body as ParsedQuery, {
      vectors: [...this.index.vectors.values()],
      vectorBySlug: this.index.vectors,
      nameIndex: this.index.nameIndex,
    })
    const cardOf = (slug: string) => {
      const summary = perfumesFor([slug], this.corpus).perfumes[0]
      const vector = this.index.vectors.get(slug)
      return summary && vector ? { ...summary, accords: Object.keys(vector.accords) } : null
    }
    const withCards = <T extends { slug: string }>(rows: T[]) =>
      rows.flatMap((row) => {
        const card = cardOf(row.slug)
        return card ? [{ ...card, ...row }] : []
      })
    if (result.status === 'ok') {
      const anchor = result.anchor === null ? null : cardOf(result.anchor)
      return { status: 200, body: { ...result, anchor, rows: withCards(result.rows) } }
    }
    if (result.status === 'pick-anchor') {
      return { status: 200, body: { ...result, choices: withCards(result.choices) } }
    }
    return { status: 200, body: result }
  }

  /** The real domain math over the fixture corpus, as the API runs it over the live one. */
  private profile(req: RecordedRequest): Reply {
    const body = req.body as {
      ratings: { slug: string; score: number }[]
      wishlist: string[]
      wardrobe: string[]
    }
    const ratings = body.ratings.map((r) => ({ id: r.slug, score: r.score }))
    const lookup = (id: string) => this.index.vectors.get(id)
    const profile = tasteProfile(
      ratings,
      body.wishlist,
      lookup,
      [...this.index.vectors.values()],
      body.wardrobe,
    )
    return { status: 200, body: profile }
  }

  private insights(req: RecordedRequest): Reply {
    const { wears } = req.body as {
      wears: { slug: string; season: string | null; occasion: string | null }[]
    }
    const inputs = wears.map((w) => ({ id: w.slug, season: w.season, occasion: w.occasion }))
    return { status: 200, body: wearInsights(inputs, (id) => this.index.vectors.get(id)) }
  }

  private auth(req: RecordedRequest, path: string, signedIn: boolean): Reply {
    if (req.method === 'GET' && path === 'user') {
      return signedIn ? { status: 200, body: this.session.user } : { status: 401, body: {} }
    }
    const refresh = path === 'token' && req.params.get('grant_type') === 'refresh_token'
    if (req.method === 'POST' && refresh) {
      return { status: 200, body: this.session }
    }
    if (req.method === 'POST' && path === 'logout') return { status: 204 }
    return NOT_FOUND
  }

  private fragrances(req: RecordedRequest, filters: Map<string, string>): Reply {
    const slug = filters.get('slug')
    if (req.method !== 'GET' || req.params.get('select') !== 'id' || !slug) return NOT_FOUND
    const rows = this.corpus.filter((p) => p.api.slug === slug).map((p) => ({ id: p.id }))
    return { status: 200, body: rows }
  }

  private wardrobeItems(req: RecordedRequest, filters: Map<string, string>): Reply {
    const id = filters.get('id')
    if (req.method === 'GET') {
      if (!this.reads(req, WARDROBE_SELECT, 'created_at.desc')) return NOT_FOUND
      const rows = [...this.wardrobe].sort((a, b) => b.created_at.localeCompare(a.created_at))
      return { status: 200, body: rows.map((row) => this.toWardrobeRow(row)) }
    }
    if (req.method === 'POST') {
      const insert = req.body as Tables['wardrobe_items']['Insert']
      if (this.wardrobe.some((row) => row.fragrance_id === insert.fragrance_id)) {
        return { status: 409, body: { code: '23505', message: 'duplicate key value' } }
      }
      this.wardrobe.push({
        id: crypto.randomUUID(),
        user_id: this.userId,
        acquired_on: null,
        created_at: this.tick(),
        ...insert,
      } as WardrobeDbRow)
      return { status: 201 }
    }
    const row = this.wardrobe.find((r) => r.id === id)
    if (req.method === 'PATCH' && row) {
      Object.assign(row, req.body as Tables['wardrobe_items']['Update'])
      return { status: 204 }
    }
    if (req.method === 'DELETE' && id) {
      this.wardrobe = this.wardrobe.filter((r) => r.id !== id)
      return { status: 204 }
    }
    return NOT_FOUND
  }

  private ratingRows(req: RecordedRequest, filters: Map<string, string>): Reply {
    if (req.method === 'GET') {
      if (!this.reads(req, RATINGS_SELECT, 'updated_at.desc')) return NOT_FOUND
      const rows = [...this.ratings].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      const body: RatingRow[] = rows.map((row) => ({
        fragrance_id: row.fragrance_id,
        score: row.score,
        updated_at: row.updated_at,
        fragrances: this.slugOf(row.fragrance_id),
      }))
      return { status: 200, body }
    }
    if (req.method === 'POST' && req.params.get('on_conflict') === 'user_id,fragrance_id') {
      const upsert = req.body as Tables['ratings']['Insert']
      const existing = this.ratings.find((r) => r.fragrance_id === upsert.fragrance_id)
      this.ratings = this.ratings.filter((r) => r !== existing)
      // merge-duplicates keeps the columns the upsert does not send.
      this.ratings.push({
        perceived_tags: existing?.perceived_tags ?? [],
        user_id: this.userId,
        ...upsert,
        updated_at: this.tick(),
      })
      return { status: 201 }
    }
    const fragranceId = filters.get('fragrance_id')
    if (req.method === 'DELETE' && fragranceId) {
      const removed = this.ratings.filter((r) => r.fragrance_id === fragranceId)
      this.ratings = this.ratings.filter((r) => r.fragrance_id !== fragranceId)
      return { status: 200, body: removed.map((r) => ({ fragrance_id: r.fragrance_id })) }
    }
    return NOT_FOUND
  }

  private wearLogRows(req: RecordedRequest, filters: Map<string, string>): Reply {
    if (req.method === 'GET') return this.readWearLogs(req, filters)
    if (req.method === 'POST') {
      const insert = req.body as Tables['wear_logs']['Insert']
      this.wearLogs.push({
        id: crypto.randomUUID(),
        user_id: this.userId,
        created_at: this.tick(),
        temp_c: null,
        season: null,
        occasion: null,
        sprays: null,
        longevity_hours: null,
        projection: null,
        rating: null,
        notes: null,
        ...insert,
      } as WearDbRow)
      return { status: 201 }
    }
    const id = filters.get('id')
    const hit = this.wearLogs.filter((r) => r.id === id)
    if (req.method === 'PATCH') {
      hit.forEach((row) => Object.assign(row, req.body as Tables['wear_logs']['Update']))
    } else if (req.method === 'DELETE') {
      this.wearLogs = this.wearLogs.filter((r) => r.id !== id)
    } else {
      return NOT_FOUND
    }
    if (!wantsRows(req.prefer)) return { status: 204 }
    return { status: 200, body: hit.map((row) => ({ id: row.id })) }
  }

  /** RLS as migrated: admins read and update every row; a member reads only their own. */
  private submissionRows(req: RecordedRequest, filters: Map<string, string>): Reply {
    const visible = this.submissions.filter((row) => this.isAdmin || row.user_id === this.userId)
    if (req.method === 'GET') {
      if (!this.reads(req, SUBMISSIONS_SELECT, 'created_at.desc')) return NOT_FOUND
      return { status: 200, body: visible }
    }
    const id = filters.get('id')
    if (req.method !== 'PATCH' || !id || req.params.get('select') !== 'id') return NOT_FOUND
    const hit = this.isAdmin ? visible.filter((row) => row.id === id) : []
    hit.forEach((row) => Object.assign(row, req.body as Tables['fragrance_submissions']['Update']))
    return { status: 200, body: hit.map((row) => ({ id: row.id })) }
  }

  private readWearLogs(req: RecordedRequest, filters: Map<string, string>): Reply {
    const select = req.params.get('select') ?? ''
    if (select === 'worn_at,season,occasion,fragrances(slug)') {
      if (req.params.get('order') !== 'id.asc') return NOT_FOUND
      const offset = Number(req.params.get('offset') ?? 0)
      const limit = Number(req.params.get('limit') ?? MAX_ROWS)
      const page = [...this.wearLogs]
        .sort((a, b) => a.id.localeCompare(b.id))
        .slice(offset, offset + Math.min(limit, MAX_ROWS))
      const body: WearRow[] = page.map((row) => ({
        worn_at: row.worn_at,
        season: row.season,
        occasion: row.occasion,
        fragrances: this.slugOf(row.fragrance_id),
      }))
      return { status: 200, body }
    }
    const slug = filters.get('fragrances.slug')
    if (!select.endsWith(',fragrances!inner(slug)') || !slug) return NOT_FOUND
    if (req.params.get('order') !== 'worn_at.desc,created_at.desc') return NOT_FOUND
    const rows = this.wearLogs
      .filter((row) => this.perfume(row.fragrance_id)?.api.slug === slug)
      .sort(
        (a, b) => b.worn_at.localeCompare(a.worn_at) || b.created_at.localeCompare(a.created_at),
      )
    const body: (WearLogRow & { fragrances: { slug: string } | null })[] = rows.map((row) => ({
      id: row.id,
      worn_at: row.worn_at,
      season: row.season,
      occasion: row.occasion,
      sprays: row.sprays,
      longevity_hours: row.longevity_hours,
      projection: row.projection,
      rating: row.rating,
      notes: row.notes,
      fragrances: this.slugOf(row.fragrance_id),
    }))
    return { status: 200, body }
  }

  private reads(req: RecordedRequest, select: string, order: string): boolean {
    return req.params.get('select') === select && req.params.get('order') === order
  }

  private toWardrobeRow(row: WardrobeDbRow): WardrobeRow {
    const perfume = this.perfume(row.fragrance_id)
    return {
      id: row.id,
      status: row.status,
      created_at: row.created_at,
      fragrances: perfume
        ? {
            slug: perfume.api.slug,
            name: perfume.api.name,
            brands: { name: perfume.api.brand },
            families: { name: perfume.familyLabel },
          }
        : null,
    }
  }

  private perfume(fragranceId: string): CorpusPerfume | undefined {
    return this.corpus.find((p) => p.id === fragranceId)
  }

  private slugOf(fragranceId: string): { slug: string } | null {
    const perfume = this.perfume(fragranceId)
    return perfume ? { slug: perfume.api.slug } : null
  }

  /** Strictly increasing timestamps, so "newest first" never ties. */
  private tick(): string {
    this.clock += 1000
    return new Date(this.clock).toISOString()
  }
}

// An object, not the bare array: Playwright reads an array option as `[value, options]`.
interface Catalogue {
  perfumes: readonly CorpusPerfume[]
}

export const test = base.extend<{ catalogue: Catalogue; backend: MockBackend }>({
  // `test.use({ catalogue: { perfumes: WORST_CASE } })` swaps the corpus at the data boundary.
  catalogue: [{ perfumes: CORPUS }, { option: true }],
  backend: async ({ page, catalogue }, use) => {
    const backend = new MockBackend(catalogue.perfumes)
    await backend.install(page)
    await use(backend)
    // Let in-flight route handlers record before checking what went unanswered.
    await page.unrouteAll({ behavior: 'wait' })
    expect(backend.unhandled, 'requests the mock does not know how to answer').toEqual([])
  },
})

export { expect }
