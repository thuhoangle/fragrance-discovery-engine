import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

test('signed out: prompts to sign in and writes nothing', async ({ page, backend }) => {
  await page.goto('/wardrobe')
  await expect(page.getByText('sign in to see your wardrobe')).toBeVisible()
  await expect(page.getByRole('button', { name: 'send magic link →' })).toBeVisible()

  await page.goto(`/perfume/${AVENTUS.api.slug}`)
  await expect(
    page.getByRole('heading', { level: 1, name: 'sign in to open this perfume' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'send magic link →' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'perfume unavailable' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: /Wardrobe status/ })).toHaveCount(0)

  // The detail queries wait for a session, so a signed-out visit never calls the API.
  expect(backend.requests.filter((r) => r.target.startsWith('api/'))).toEqual([])
  expect(backend.requests.filter((r) => r.target.startsWith('rest/'))).toEqual([])
  expect(backend.writes()).toEqual([])
})

test('an expired session (API 401) shows the sign-in prompt, not "unavailable"', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.route('**/api/perfumes/**', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: '{"error":"unauthorized"}',
    }),
  )
  await page.goto(`/perfume/${AVENTUS.api.slug}`)
  await expect(
    page.getByRole('heading', { level: 1, name: 'sign in to open this perfume' }),
  ).toBeVisible()
  // One refresh is tried; the API still says 401, so the local session is dropped.
  await expect(page.getByRole('button', { name: 'send magic link →' })).toBeVisible()
  await expect(page.getByText('signed in as')).toHaveCount(0)
  expect(backend.requests.filter((r) => r.target === 'auth/token')).toHaveLength(1)
})
