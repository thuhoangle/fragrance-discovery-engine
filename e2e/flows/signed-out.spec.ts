import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

// The API needs a JWT, so signed out the detail page stops at its error state and
// never renders the wardrobe / rating / wear-log controls.
test('signed out: prompts to sign in and writes nothing', async ({ page, backend }) => {
  await page.goto('/wardrobe')
  await expect(page.getByText('sign in to see your wardrobe')).toBeVisible()
  await expect(page.getByRole('button', { name: 'send magic link →' })).toBeVisible()

  await page.goto(`/perfume/${AVENTUS.api.slug}`)
  await expect(page.getByRole('heading', { level: 1, name: 'perfume unavailable' })).toBeVisible()
  await expect(page.getByText('unauthorized')).toBeVisible()
  await expect(page.getByRole('group', { name: /Wardrobe status/ })).toHaveCount(0)

  const apiCall = backend.requests.find((r) => r.target === `api/perfumes/${AVENTUS.api.slug}`)
  expect(apiCall).toBeDefined()
  expect(backend.requests.filter((r) => r.target.startsWith('rest/'))).toEqual([])
  expect(backend.writes()).toEqual([])
})
