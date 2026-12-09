#!/usr/bin/env node
/**
 * RLS two-user isolation test — M0 DoD: "RLS test proves user A can't read
 * user B's rows" (docs/plan.md §8). Also proves the invite-only gate.
 *
 * Requires a LIVE Supabase project (cloud or `supabase start` local stack —
 * Docker needed for the local one). No extra deps, Node ≥18 fetch only.
 *
 *   SUPABASE_URL=http://127.0.0.1:54321 \
 *   SUPABASE_ANON_KEY=<anon> \
 *   SUPABASE_SERVICE_KEY=<service_role> \
 *   npx tsx scripts/rls-two-user-test.mts
 *
 * What it verifies:
 *   1. invite gate  — a non-allowlisted email cannot sign up
 *   2. isolation    — user A cannot SELECT / UPDATE / DELETE user B's rows, and
 *                     cannot insert or reassign a row so another user owns it
 *   3. stamping     — a row inserted without user_id is owned by its creator
 *   4. ratings      — one rating per user × perfume via upsert; only the owner
 *                     can read, change or clear it
 *   5. wear logs    — many logs per user × perfume; only the owner can read, edit
 *                     or delete them, and nobody can file a log under another user
 *   6. anon lock    — unauthenticated requests get no data from reference tables
 *   7. submissions  — a member reads only their own submissions, edits one only
 *                     while it is pending and cannot approve it; an admin (role
 *                     in app_metadata) reads and decides all of them; a role a
 *                     member writes into user_metadata grants nothing
 *
 * Exit 0 = all green; 1 = any leak or gate failure. Throwaway data only
 * (three users, one fragrance, their submissions), removed again at the end;
 * rerunnable (unique suffixes). Section 7 needs migration
 * 20261210100000_submission_review.sql to be live.
 */

const { SUPABASE_URL: URL, SUPABASE_ANON_KEY: ANON, SUPABASE_SERVICE_KEY: SERVICE } = process.env

const need = (v: string | undefined, name: string) => {
  if (!v) throw new Error(`missing ${name} — set SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_KEY`)
  return v
}
const base = need(URL, 'SUPABASE_URL').replace(/\/$/, '')
const anon = need(ANON, 'SUPABASE_ANON_KEY')
const service = need(SERVICE, 'SUPABASE_SERVICE_KEY')

const run = Math.random().toString(36).slice(2, 8)
const EMAIL_A = `rls-a-${run}@test.local`
const EMAIL_B = `rls-b-${run}@test.local`
const EMAIL_ADMIN = `rls-admin-${run}@test.local`
const EMAIL_STRANGER = `rls-stranger-${run}@test.local`
const PASSWORD = `rls-${crypto.randomUUID()}`
const SLUG = `rls-test-${run}`

const json = async <T,>(res: Response, what: string): Promise<T> => {
  const text = await res.text()
  let body: unknown
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!res.ok) throw new Error(`${what} → HTTP ${res.status}: ${text.slice(0, 200)}`)
  return body as T
}

/** Every assertion must pass, else the test fails loudly. */
let failures = 0
function check(name: string, cond: boolean, detail = '') {
  if (cond) console.log(`  ✓ ${name}`)
  else {
    failures++
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const authHeaders = (key: string) => ({
  apikey: key,
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
})

interface WardrobeRow {
  id: string
  user_id: string
  status: string
}

/** What this run created, so cleanup removes exactly that and nothing older. */
const created: { userIds: string[]; fragrance: boolean; allowlist: boolean } = {
  userIds: [],
  fragrance: false,
  allowlist: false,
}

async function main() {
  console.log(`\nRLS two-user test run ${run} against ${base}\n`)

  // --- setup: allowlist both test users, not the stranger -----------------
  console.log('setup:')
  // The admin row goes in its own request: PostgREST bulk inserts need matching keys.
  await json(
    await fetch(`${base}/rest/v1/invite_allowlist`, {
      method: 'POST',
      headers: { ...authHeaders(service), Prefer: 'return=minimal' },
      body: JSON.stringify([{ email: EMAIL_A }, { email: EMAIL_B }]),
    }),
    'allowlist insert',
  )
  created.allowlist = true
  await json(
    await fetch(`${base}/rest/v1/invite_allowlist`, {
      method: 'POST',
      headers: { ...authHeaders(service), Prefer: 'return=minimal' },
      body: JSON.stringify([{ email: EMAIL_ADMIN, role_: 'admin' }]),
    }),
    'allowlist admin insert',
  )
  console.log('  ✓ allowlisted A + B as members and one admin (stranger left out)')

  await json(
    await fetch(`${base}/rest/v1/fragrances`, {
      method: 'POST',
      headers: { ...authHeaders(service), Prefer: 'return=representation' },
      body: JSON.stringify([{ name: 'RLS Test Fragrance', slug: SLUG, status: 'active' }]),
    }),
    'seed fragrance',
  )
  created.fragrance = true
  const fragranceId = (await json<{ id: string }[]>(
    await fetch(`${base}/rest/v1/fragrances?select=id&slug=eq.${SLUG}`, {
      headers: authHeaders(service),
    }),
    'fetch fragrance id',
  ))[0].id
  console.log('  ✓ seeded one fragrance for wardrobe rows')

  const adminCreate = async (email: string) => {
    const u = await json<{ id: string }>(
      await fetch(`${base}/auth/v1/admin/users`, {
        method: 'POST',
        headers: authHeaders(service),
        body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }),
      }),
      `admin create ${email}`,
    )
    created.userIds.push(u.id)
    return u.id as string
  }
  const idA = await adminCreate(EMAIL_A)
  const idB = await adminCreate(EMAIL_B)
  await adminCreate(EMAIL_ADMIN)

  const signIn = async (email: string) =>
    json<{ access_token: string }>(
      await fetch(`${base}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: authHeaders(anon),
        body: JSON.stringify({ email, password: PASSWORD }),
      }),
      `sign in ${email}`,
    )
  const tokenA = (await signIn(EMAIL_A)).access_token
  const tokenB = (await signIn(EMAIL_B)).access_token
  const tokenAdmin = (await signIn(EMAIL_ADMIN)).access_token
  console.log('  ✓ both invited users can sign in (magic-path via password grant)')

  const userHeaders = (token: string) => ({
    apikey: anon,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  })

  // --- 1. invite gate: stranger cannot sign up ----------------------------
  console.log('\n1. invite gate:')
  const signupRes = await fetch(`${base}/auth/v1/signup`, {
    method: 'POST',
    headers: authHeaders(anon),
    body: JSON.stringify({ email: EMAIL_STRANGER, password: PASSWORD }),
  })
  // Cloud returns 500 (hook raised) or 4xx; either way the signup must not
  // succeed. The stronger proof is that they cannot then sign in at all.
  check('stranger signup is rejected', signupRes.status >= 400, `HTTP ${signupRes.status}`)
  const strangerSignIn = await fetch(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(anon),
    body: JSON.stringify({ email: EMAIL_STRANGER, password: PASSWORD }),
  })
  check('stranger cannot sign in afterwards', strangerSignIn.status >= 400, `HTTP ${strangerSignIn.status}`)

  // --- 2. positive path: A writes and reads her own row --------------------
  console.log('\n2. ownership + isolation:')
  const mine = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items`, {
      method: 'POST',
      headers: { ...userHeaders(tokenA), Prefer: 'return=representation' },
      // note: NO user_id sent — the DB must stamp auth.uid()
      body: JSON.stringify([{ fragrance_id: fragranceId, status: 'owned' }]),
    }),
    'A inserts wardrobe row',
  )
  const myRow = mine[0]
  check('A’s row was stamped with A’s user id', myRow.user_id === idA, `got ${myRow.user_id}`)

  const aSees = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?select=id,user_id`, {
      headers: userHeaders(tokenA),
    }),
    'A selects wardrobe',
  )
  check('A reads exactly her own row', aSees.length === 1 && aSees[0].user_id === idA)

  const bSees = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?select=id,user_id`, {
      headers: userHeaders(tokenB),
    }),
    'B selects wardrobe',
  )
  check('B cannot see A’s row (RLS filters it out)', bSees.length === 0, `B saw ${bSees.length} rows`)

  // --- 3. writes across ownership must be no-ops ---------------------------
  const upd = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?user_id=eq.${idA}`, {
      method: 'PATCH',
      headers: { ...userHeaders(tokenB), Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'wishlist' }),
    }),
    'B tries to edit A’s rows',
  )
  check('B cannot update A’s rows (0 affected)', Array.isArray(upd) && upd.length === 0, `returned ${JSON.stringify(upd).slice(0, 80)}`)

  const stillOwned = await json<{ status: string }[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?select=status&id=eq.${myRow.id}`, {
      headers: userHeaders(tokenA),
    }),
    'A re-reads her row after B’s attempt',
  )
  check('A’s row is unchanged after B’s PATCH', stillOwned[0]?.status === 'owned')

  const del = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?user_id=eq.${idA}`, {
      method: 'DELETE',
      headers: { ...userHeaders(tokenB), Prefer: 'return=representation' },
    }),
    'B tries to delete A’s rows',
  )
  check('B cannot delete A’s rows (0 deleted)', Array.isArray(del) && del.length === 0, `deleted ${JSON.stringify(del).slice(0, 80)}`)

  // --- writes that would hand a row to someone else must be rejected ------
  const forged = await fetch(`${base}/rest/v1/wardrobe_items`, {
    method: 'POST',
    headers: { ...userHeaders(tokenB), Prefer: 'return=minimal' },
    body: JSON.stringify([{ fragrance_id: fragranceId, status: 'owned', user_id: idA }]),
  })
  check('B cannot insert a row owned by A', forged.status >= 400, `HTTP ${forged.status}`)

  const bOwn = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items`, {
      method: 'POST',
      headers: { ...userHeaders(tokenB), Prefer: 'return=representation' },
      body: JSON.stringify([{ fragrance_id: fragranceId, status: 'sample' }]),
    }),
    'B inserts own wardrobe row',
  )
  const bRow = bOwn[0]
  check('B’s row was stamped with B’s user id', bRow?.user_id === idB, `got ${bRow?.user_id}`)

  const handOff = await fetch(`${base}/rest/v1/wardrobe_items?id=eq.${bRow?.id}`, {
    method: 'PATCH',
    headers: { ...userHeaders(tokenB), Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: idA }),
  })
  check('B cannot reassign its own row to A', handOff.status >= 400, `HTTP ${handOff.status}`)

  const aAfter = await json<WardrobeRow[]>(
    await fetch(`${base}/rest/v1/wardrobe_items?select=id,user_id`, {
      headers: userHeaders(tokenA),
    }),
    'A re-reads wardrobe after B’s writes',
  )
  check(
    'A still sees only her one row',
    aAfter.length === 1 && aAfter[0]?.id === myRow.id,
    `A saw ${aAfter.length} rows`,
  )

  await ratingChecks({ fragranceId, idA, idB, headersA: userHeaders(tokenA), headersB: userHeaders(tokenB) })
  await wearLogChecks({ fragranceId, idA, idB, headersA: userHeaders(tokenA), headersB: userHeaders(tokenB) })

  // --- 4. anon lock: reference tables return ZERO rows without a session ----
  // Supabase auto-grants table-level SELECT to anon for new public tables, so
  // the anon request is 200 — but RLS still filters every row out. An empty
  // body IS the lock; a row would be the leak.
  console.log('\n5. anon lock:')
  const anonRef = await fetch(`${base}/rest/v1/fragrances?select=id&limit=5`, {
    headers: { apikey: anon },
  })
  const anonBody = await anonRef.json().catch(() => [])
  check(
    'anon sees zero reference rows',
    Array.isArray(anonBody) && anonBody.length === 0,
    `HTTP ${anonRef.status}, rows ${JSON.stringify(anonBody).slice(0, 80)}`,
  )

  await submissionChecks({
    idA,
    idB,
    headersA: userHeaders(tokenA),
    headersB: userHeaders(tokenB),
    headersAdmin: userHeaders(tokenAdmin),
    signInB: async () => userHeaders((await signIn(EMAIL_B)).access_token),
  })
}

interface SubmissionRow {
  id: string
  user_id: string
  name: string
  status: string
}

/**
 * Submissions and the admin review: members see and edit only their own
 * pending rows; the admin reads and decides every row. Production may hold
 * real submissions, so the admin's reads are limited to this run's ids.
 */
async function submissionChecks(input: {
  idA: string
  idB: string
  headersA: Record<string, string>
  headersB: Record<string, string>
  headersAdmin: Record<string, string>
  signInB: () => Promise<Record<string, string>>
}) {
  const { idA, idB, headersA, headersB, headersAdmin } = input
  console.log('\n6. submissions + admin review:')
  const subs = `${base}/rest/v1/fragrance_submissions`
  const submit = (headers: Record<string, string>, name: string) =>
    fetch(subs, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify([{ name: `${name} ${run}` }]),
    }).then((res) => json<SubmissionRow[]>(res, `submit ${name}`))
  const readAs = (headers: Record<string, string>, query: string, what: string) =>
    fetch(`${subs}?select=id,user_id,name,status&${query}`, { headers }).then((res) =>
      json<SubmissionRow[]>(res, what),
    )
  const patch = (headers: Record<string, string>, id: string | undefined, body: object) =>
    fetch(`${subs}?id=eq.${id}`, {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify(body),
    })

  const [subA] = await submit(headersA, 'A suggestion')
  const [subB] = await submit(headersB, 'B suggestion')
  check(
    'submissions are stamped with their author and start pending',
    subA?.user_id === idA && subB?.user_id === idB && subA.status === 'pending',
    `got ${JSON.stringify([subA, subB]).slice(0, 160)}`,
  )

  const preApproved = await fetch(subs, {
    method: 'POST',
    headers: { ...headersB, Prefer: 'return=minimal' },
    body: JSON.stringify([{ name: `B pre-approved ${run}`, status: 'approved' }]),
  })
  check('B cannot insert a submission already approved', preApproved.status >= 400, `HTTP ${preApproved.status}`)

  const bSees = await readAs(headersB, '', 'B reads submissions')
  check('B sees only its own submission', bSees.length === 1 && bSees[0]?.id === subB?.id, `B saw ${bSees.length}`)

  const selfApprove = await patch(headersA, subA?.id, { status: 'approved' })
  check('A cannot approve her own submission', selfApprove.status >= 400, `HTTP ${selfApprove.status}`)

  const bApproves = await json<SubmissionRow[]>(
    await patch(headersB, subA?.id, { status: 'approved' }),
    'B tries to approve A’s submission',
  )
  check('B cannot approve A’s submission (0 affected)', bApproves.length === 0, `returned ${bApproves.length}`)

  const forgedRole = await fetch(`${base}/auth/v1/user`, {
    method: 'PUT',
    headers: headersB,
    body: JSON.stringify({ data: { role: 'admin' } }),
  })
  check('B can write role=admin into its own user_metadata', forgedRole.ok, `HTTP ${forgedRole.status}`)
  const headersForged = await input.signInB()
  const forgedSees = await readAs(headersForged, '', 'B (forged user_metadata) reads submissions')
  check(
    'a user_metadata role grants no admin read',
    forgedSees.length === 1 && forgedSees[0]?.id === subB?.id,
    `B saw ${forgedSees.length}`,
  )
  const forgedApproves = await json<SubmissionRow[]>(
    await patch(headersForged, subA?.id, { status: 'approved' }),
    'B (forged user_metadata) tries to approve',
  )
  check('a user_metadata role grants no admin write', forgedApproves.length === 0, `returned ${forgedApproves.length}`)

  const runIds = `id=in.(${subA?.id},${subB?.id})`
  const adminSees = await readAs(headersAdmin, runIds, 'admin reads this run’s submissions')
  check('the admin reads every author’s submission', adminSees.length === 2, `admin saw ${adminSees.length}`)

  const approved = await json<SubmissionRow[]>(
    await patch(headersAdmin, subA?.id, { status: 'approved' }),
    'admin approves A’s submission',
  )
  check('the admin can approve a submission', approved[0]?.status === 'approved', `returned ${JSON.stringify(approved).slice(0, 120)}`)
  const rejected = await json<SubmissionRow[]>(
    await patch(headersAdmin, subB?.id, { status: 'rejected' }),
    'admin rejects B’s submission',
  )
  check('the admin can reject a submission', rejected[0]?.status === 'rejected', `returned ${JSON.stringify(rejected).slice(0, 120)}`)

  const editReviewed = await json<SubmissionRow[]>(
    await patch(headersA, subA?.id, { name: `edited ${run}` }),
    'A tries to edit her reviewed submission',
  )
  check('A cannot edit a submission once it is reviewed', editReviewed.length === 0, `returned ${editReviewed.length}`)

  const reopen = await patch(headersB, subB?.id, { status: 'pending' })
  const bAfter = await readAs(headersB, `id=eq.${subB?.id}`, 'B re-reads its submission')
  check(
    'B cannot reopen its rejected submission',
    bAfter[0]?.status === 'rejected',
    `HTTP ${reopen.status}, status ${bAfter[0]?.status}`,
  )
}

interface RatingRow {
  user_id: string
  fragrance_id: string
  score: number
  updated_at: string
}

/**
 * Ratings: one row per (user, perfume), upserted on the primary key the way
 * the SPA does it, and invisible / untouchable for anyone but the owner.
 */
async function ratingChecks(input: {
  fragranceId: string
  idA: string
  idB: string
  headersA: Record<string, string>
  headersB: Record<string, string>
}) {
  const { fragranceId, idA, idB, headersA, headersB } = input
  console.log('\n3. ratings:')
  const ratings = `${base}/rest/v1/ratings`
  const upsert = (headers: Record<string, string>, score: number, what: string) =>
    fetch(`${ratings}?on_conflict=user_id,fragrance_id`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify([{ fragrance_id: fragranceId, score }]),
    }).then((res) => json<RatingRow[]>(res, what))
  const readAs = (headers: Record<string, string>, what: string) =>
    fetch(`${ratings}?select=user_id,fragrance_id,score,updated_at`, { headers }).then((res) =>
      json<RatingRow[]>(res, what),
    )

  const [first] = await upsert(headersA, 2, 'A rates the fragrance')
  check('A’s rating was stamped with A’s user id', first?.user_id === idA, `got ${first?.user_id}`)
  const [second] = await upsert(headersA, 1, 'A changes her rating')
  const aRatings = await readAs(headersA, 'A reads ratings')
  check(
    'a second upsert updates A’s one rating in place',
    aRatings.length === 1 && aRatings[0]?.score === 1,
    `A saw ${JSON.stringify(aRatings).slice(0, 120)}`,
  )
  check(
    'the update moved updated_at',
    !!first && !!second && second.updated_at > first.updated_at,
    `${first?.updated_at} → ${second?.updated_at}`,
  )

  const bSees = await readAs(headersB, 'B reads ratings')
  check('B cannot see A’s rating', bSees.length === 0, `B saw ${bSees.length} rows`)

  const upd = await json<RatingRow[]>(
    await fetch(`${ratings}?user_id=eq.${idA}`, {
      method: 'PATCH',
      headers: { ...headersB, Prefer: 'return=representation' },
      body: JSON.stringify({ score: -2 }),
    }),
    'B tries to change A’s rating',
  )
  check('B cannot update A’s rating (0 affected)', upd.length === 0, `returned ${upd.length}`)

  const del = await json<RatingRow[]>(
    await fetch(`${ratings}?user_id=eq.${idA}`, {
      method: 'DELETE',
      headers: { ...headersB, Prefer: 'return=representation' },
    }),
    'B tries to delete A’s rating',
  )
  check('B cannot delete A’s rating (0 deleted)', del.length === 0, `deleted ${del.length}`)

  const forged = await fetch(ratings, {
    method: 'POST',
    headers: { ...headersB, Prefer: 'return=minimal' },
    body: JSON.stringify([{ fragrance_id: fragranceId, score: -2, user_id: idA }]),
  })
  check('B cannot insert a rating owned by A', forged.status >= 400, `HTTP ${forged.status}`)

  const [bRow] = await upsert(headersB, -2, 'B rates the same fragrance')
  check('B’s rating is its own row', bRow?.user_id === idB, `got ${bRow?.user_id}`)

  const aAfter = await readAs(headersA, 'A re-reads ratings after B’s writes')
  check(
    'A’s rating is unchanged after B’s writes',
    aAfter.length === 1 && aAfter[0]?.score === 1,
    `A saw ${JSON.stringify(aAfter).slice(0, 120)}`,
  )

  // Needs the "rating delete own" policy (migration 20261209100000).
  const cleared = await json<RatingRow[]>(
    await fetch(`${ratings}?fragrance_id=eq.${fragranceId}`, {
      method: 'DELETE',
      headers: { ...headersA, Prefer: 'return=representation' },
    }),
    'A clears her rating',
  )
  const aGone = await readAs(headersA, 'A reads ratings after clearing')
  check(
    'A can clear her own rating, and only hers',
    cleared.length === 1 && cleared[0]?.user_id === idA && aGone.length === 0,
    `deleted ${cleared.length}, A still sees ${aGone.length}`,
  )
  const bStill = await readAs(headersB, 'B reads ratings after A cleared')
  check('B’s rating survives A clearing hers', bStill.length === 1, `B saw ${bStill.length}`)
}

interface WearLogRow {
  id: string
  user_id: string
  sprays: number | null
  notes: string | null
}

/**
 * Wear logs: several rows per (user, perfume), written the way the SPA does it
 * (insert, patch by id, delete by id) and invisible / untouchable for anyone but
 * the owner.
 */
async function wearLogChecks(input: {
  fragranceId: string
  idA: string
  idB: string
  headersA: Record<string, string>
  headersB: Record<string, string>
}) {
  const { fragranceId, idA, idB, headersA, headersB } = input
  console.log('\n4. wear logs:')
  const logs = `${base}/rest/v1/wear_logs`
  const columns = 'select=id,user_id,sprays,notes'
  const insert = (headers: Record<string, string>, body: object, what: string) =>
    fetch(logs, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify([{ fragrance_id: fragranceId, ...body }]),
    }).then((res) => json<WearLogRow[]>(res, what))
  const readAs = (headers: Record<string, string>, what: string) =>
    fetch(`${logs}?${columns}&order=created_at`, { headers }).then((res) =>
      json<WearLogRow[]>(res, what),
    )
  const write = (method: 'PATCH' | 'DELETE', filter: string, headers: Record<string, string>, what: string, body?: object) =>
    fetch(`${logs}?${filter}`, {
      method,
      headers: { ...headers, Prefer: 'return=representation' },
      body: body ? JSON.stringify(body) : undefined,
    }).then((res) => json<WearLogRow[]>(res, what))

  const [first] = await insert(headersA, { sprays: 3, notes: 'first wear' }, 'A logs a wear')
  check('A’s wear log was stamped with A’s user id', first?.user_id === idA, `got ${first?.user_id}`)
  const [second] = await insert(headersA, { sprays: 2 }, 'A logs a second wear')
  const aLogs = await readAs(headersA, 'A reads wear logs')
  check('A can keep several logs for one perfume', aLogs.length === 2, `A saw ${aLogs.length}`)

  const bSees = await readAs(headersB, 'B reads wear logs')
  check('B cannot see A’s wear logs', bSees.length === 0, `B saw ${bSees.length} rows`)

  const upd = await write('PATCH', `id=eq.${first?.id}`, headersB, 'B tries to edit A’s log', { sprays: 9 })
  check('B cannot update A’s wear log (0 affected)', upd.length === 0, `returned ${upd.length}`)
  const del = await write('DELETE', `user_id=eq.${idA}`, headersB, 'B tries to delete A’s logs')
  check('B cannot delete A’s wear logs (0 deleted)', del.length === 0, `deleted ${del.length}`)

  const forged = await fetch(logs, {
    method: 'POST',
    headers: { ...headersB, Prefer: 'return=minimal' },
    body: JSON.stringify([{ fragrance_id: fragranceId, user_id: idA }]),
  })
  check('B cannot insert a wear log owned by A', forged.status >= 400, `HTTP ${forged.status}`)

  const [bLog] = await insert(headersB, { sprays: 1 }, 'B logs its own wear')
  check('B’s wear log is its own row', bLog?.user_id === idB, `got ${bLog?.user_id}`)
  const handOff = await fetch(`${logs}?id=eq.${bLog?.id}`, {
    method: 'PATCH',
    headers: { ...headersB, Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: idA }),
  })
  check('B cannot reassign its wear log to A', handOff.status >= 400, `HTTP ${handOff.status}`)

  const aAfter = await readAs(headersA, 'A re-reads wear logs after B’s writes')
  check(
    'A’s wear logs are unchanged after B’s writes',
    aAfter.length === 2 && aAfter[0]?.sprays === 3 && aAfter[1]?.sprays === 2,
    `A saw ${JSON.stringify(aAfter).slice(0, 160)}`,
  )

  const edited = await write('PATCH', `id=eq.${first?.id}`, headersA, 'A edits her log', { sprays: 4, notes: null })
  check(
    'A can edit her own log, including clearing a field',
    edited.length === 1 && edited[0]?.sprays === 4 && edited[0]?.notes === null,
    `returned ${JSON.stringify(edited).slice(0, 120)}`,
  )
  const removed = await write('DELETE', `id=eq.${second?.id}`, headersA, 'A deletes her second log')
  const aLeft = await readAs(headersA, 'A reads wear logs after deleting')
  check(
    'A can delete her own log, and only that one',
    removed.length === 1 && aLeft.length === 1 && aLeft[0]?.id === first?.id,
    `deleted ${removed.length}, A still sees ${aLeft.length}`,
  )
  const bStill = await readAs(headersB, 'B reads wear logs after A’s writes')
  check('B’s wear log survives A’s edits', bStill.length === 1 && bStill[0]?.sprays === 1, `B saw ${bStill.length}`)
}

/** Remove this run's users (cascades their rows), fragrance and allowlist entries. */
async function cleanup() {
  const headers = authHeaders(service)
  const results: Response[] = []
  for (const id of created.userIds) {
    results.push(await fetch(`${base}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers }))
  }
  if (created.fragrance) {
    results.push(
      await fetch(`${base}/rest/v1/fragrances?slug=eq.${SLUG}`, { method: 'DELETE', headers }),
    )
  }
  if (created.allowlist) {
    const emails = [EMAIL_A, EMAIL_B, EMAIL_ADMIN].map(encodeURIComponent).join(',')
    results.push(
      await fetch(`${base}/rest/v1/invite_allowlist?email=in.(${emails})`, {
        method: 'DELETE',
        headers,
      }),
    )
  }
  const failed = results.filter((res) => !res.ok)
  if (failed.length > 0) {
    failures++
    const detail = failed.map((res) => `${res.url} → ${res.status}`).join('; ')
    console.error(`  ✗ cleanup: ${detail}`)
  } else {
    console.log(`  ✓ cleanup: removed run ${run}'s users, fragrance and allowlist rows`)
  }
}

try {
  await main()
} catch (err) {
  failures++
  console.error(`\nFATAL: ${(err as Error).message}`)
} finally {
  await cleanup()
}
console.log(failures === 0 ? '\nALL RLS CHECKS PASSED\n' : `\n${failures} CHECK(S) FAILED\n`)
process.exit(failures === 0 ? 0 : 1)