import { describe, expect, it } from 'vitest'
import { adminStatus, sessionIsAdmin, splitSubmissions, type Submission } from './admin'
import { ApiError } from './api'

const idle = { isPending: false, error: null }
const base = { authLoading: false, signedIn: true, report: idle, submissions: idle }

describe('adminStatus', () => {
  it('waits for the session, then asks a signed-out visitor to sign in', () => {
    expect(adminStatus({ ...base, authLoading: true })).toBe('checking-session')
    expect(adminStatus({ ...base, signedIn: false })).toBe('signed-out')
  })

  it('treats a 403 from the report as not an admin, even while submissions are idle', () => {
    const report = { isPending: false, error: new ApiError('forbidden', 403) }
    expect(adminStatus({ ...base, report, submissions: { isPending: true, error: null } })).toBe(
      'forbidden',
    )
  })

  it('reports any other failure as an error', () => {
    expect(adminStatus({ ...base, report: { isPending: false, error: new ApiError('down', 503) } })).toBe(
      'error',
    )
    expect(adminStatus({ ...base, submissions: { isPending: false, error: new Error('rls') } })).toBe(
      'error',
    )
  })

  it('is loading until both the report and the submissions are in', () => {
    expect(adminStatus({ ...base, report: { isPending: true, error: null } })).toBe('loading')
    expect(adminStatus({ ...base, submissions: { isPending: true, error: null } })).toBe('loading')
    expect(adminStatus(base)).toBe('ready')
  })
})

describe('sessionIsAdmin', () => {
  it('is true only for app_metadata.role = admin', () => {
    expect(sessionIsAdmin({ role: 'admin' })).toBe(true)
    expect(sessionIsAdmin({ role: 'member' })).toBe(false)
    expect(sessionIsAdmin({})).toBe(false)
    expect(sessionIsAdmin(undefined)).toBe(false)
  })
})

const submission = (id: string, status: Submission['status'], createdAt: string): Submission => ({
  id,
  name: id,
  brand: null,
  notes: [],
  accords: [],
  status,
  createdAt,
})

describe('splitSubmissions', () => {
  it('puts pending rows in waiting and the rest in decided, newest first', () => {
    const { waiting, decided } = splitSubmissions([
      submission('old-wait', 'pending', '2026-12-01T00:00:00Z'),
      submission('approved', 'approved', '2026-12-03T00:00:00Z'),
      submission('new-wait', 'pending', '2026-12-05T00:00:00Z'),
      submission('rejected', 'rejected', '2026-12-04T00:00:00Z'),
    ])
    expect(waiting.map((s) => s.id)).toEqual(['new-wait', 'old-wait'])
    expect(decided.map((s) => s.id)).toEqual(['rejected', 'approved'])
  })

  it('returns two empty lists for no submissions', () => {
    expect(splitSubmissions([])).toEqual({ waiting: [], decided: [] })
  })
})
