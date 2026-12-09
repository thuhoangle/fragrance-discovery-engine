import { expect, test } from '../support/backend'

test('an admin approves a submission, reopens it and reads the corpus report', async ({
  page,
  backend,
}) => {
  backend.makeAdmin()
  const tobacco = backend.seedSubmission({
    name: 'Tobacco Honey',
    brand: 'Maison Test',
    base_notes: ['Tobacco', 'Honey'],
  })
  backend.seedSubmission({ name: 'Rose Smoke' })
  backend.seedSubmission({ name: 'Old Idea', status: 'rejected' })
  await backend.signIn(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Admin' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Review' })).toBeVisible()
  const queue = page.getByRole('region', { name: /Submissions waiting/ })
  await expect(queue.getByRole('heading', { name: 'Submissions waiting 2' })).toBeVisible()
  await expect(queue.getByText('notes: Tobacco, Honey')).toBeVisible()

  await queue.getByRole('button', { name: 'approve: Tobacco Honey' }).click()
  await expect(queue.getByRole('heading', { name: 'Submissions waiting 1' })).toBeVisible()
  expect(tobacco.status).toBe('approved')

  await queue.getByText('decided · 2').click()
  await queue.getByRole('button', { name: 'reopen: Tobacco Honey' }).click()
  await expect(queue.getByRole('heading', { name: 'Submissions waiting 2' })).toBeVisible()
  expect(tobacco.status).toBe('pending')

  const corpus = page.getByRole('region', { name: /Corpus/ })
  await expect(corpus.getByText('785', { exact: true })).toBeVisible()
  await corpus.getByText('test stubs', { exact: true }).last().click()
  await expect(corpus.getByRole('link', { name: 'RLS Test Fragrance' })).toBeVisible()
  await corpus.getByText('merged copies pointing nowhere').click()
  await expect(corpus.getByText('Creed · 5 notes · no target')).toBeVisible()
})

test('a member is told the page is for admins and never reads submissions', async ({
  page,
  backend,
}) => {
  backend.seedSubmission({ name: 'Someone Else’s Idea' })
  await backend.signIn(page)
  await page.goto('/admin')

  await expect(page.getByRole('alert')).toContainText('admins only')
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0)
  await expect(page.getByText('Someone Else’s Idea')).toHaveCount(0)
  expect(backend.requests.filter((r) => r.target === 'api/admin/review')).toHaveLength(1)
  expect(backend.requests.filter((r) => r.target === 'rest/fragrance_submissions')).toEqual([])
  expect(backend.writes()).toEqual([])
})

test('an admin with no submissions sees the empty queue', async ({ page, backend }) => {
  backend.makeAdmin()
  await backend.signIn(page)
  await page.goto('/admin')

  await expect(page.getByText('no submissions waiting.', { exact: false })).toBeVisible()
  await expect(page.getByText(/^decided/)).toHaveCount(0)
})

test('a failing report shows the error state', async ({ page, backend }) => {
  backend.makeAdmin()
  backend.fail('GET', 'api/admin/review')
  await backend.signIn(page)
  await page.goto('/admin')

  await expect(page.getByRole('alert')).toContainText('review unavailable')
  expect(backend.requests.filter((r) => r.target === 'rest/fragrance_submissions')).toEqual([])
})

test('signed out: asks to sign in and calls nothing', async ({ page, backend }) => {
  await page.goto('/admin')
  await expect(page.getByText('sign in to review')).toBeVisible()
  await expect(page.getByRole('button', { name: 'send magic link →' })).toBeVisible()
  expect(backend.requests.filter((r) => r.target.startsWith('api/'))).toEqual([])
})
