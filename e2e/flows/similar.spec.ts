import { AVENTUS } from '../support/fixtures'
import { expect, test } from '../support/backend'

test('similar panel explains each neighbour with shares, differences and data notes', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto(`/perfume/${AVENTUS.api.slug}`)

  await expect(page.getByText('Why they match — Club de Nuit Intense Man')).toBeVisible()
  const shares = page.getByRole('region', { name: 'Shares' })
  await expect(shares.getByRole('listitem')).toHaveText([
    'birch 21%',
    'pineapple 12%',
    'fruity accord',
    'woody accord',
  ])
  await expect(shares.getByText('shared notes 36% · shared accords 26% of the match')).toBeVisible()
  const differs = page.getByRole('region', { name: 'Differs' })
  await expect(differs.getByRole('img', { name: 'fresh to warm: warmer +0.30' })).toBeVisible()
  await expect(differs.getByRole('listitem')).toContainText(['adds leather accord', 'lacks oakmoss'])
  await expect(page.getByRole('region', { name: 'Data note' })).toHaveCount(0)

  await page.getByRole('button', { name: 'why Explorer matches' }).click()
  await expect(page.getByRole('button', { name: 'why Explorer matches' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('Why they match — Explorer')).toBeVisible()
  await expect(differs.getByRole('img', { name: 'clean to sensual: cleaner −0.25' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Data note' })).toHaveText(
    /Explorer: only 3 notes listed/,
  )
  expect(backend.writes()).toEqual([])
})
