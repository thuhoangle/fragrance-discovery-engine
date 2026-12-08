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

test('filters narrow the similar list, live in the URL and clear again', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto(`/perfume/${AVENTUS.api.slug}`)
  const names = page.getByRole('link', { name: /Club de Nuit Intense Man|Explorer/ })
  await expect(names).toHaveCount(2)

  await page.getByRole('button', { name: 'filter →' }).click()
  const form = page.getByRole('form', { name: 'Filter similar perfumes' })
  await form.getByLabel('accord').selectOption('leather')
  await expect(page).toHaveURL(/[?&]accord=leather/)
  await expect(names).toHaveText(['Club de Nuit Intense Man'])
  await expect(page.getByText('1 perfume matches')).toBeVisible()
  const lastCall = backend.requests.filter((r) => r.target === 'api/similarity').at(-1)
  expect(lastCall?.params.get('accord')).toBe('leather')

  await page.getByRole('button', { name: 'remove accord: leather' }).click()
  await expect(names).toHaveCount(2)
  await expect(page).not.toHaveURL(/accord=/)

  await form.getByLabel('note').fill('pineapple')
  await form.getByLabel('note').press('Enter')
  await expect(page).toHaveURL(/[?&]note=pineapple/)
  await expect(names).toHaveText(['Club de Nuit Intense Man'])
})

test('a filtered link opens with the filter applied, and an empty result says so', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto(`/perfume/${AVENTUS.api.slug}?family=citrus`)
  await expect(page.getByText('nothing in the catalogue matches these filters')).toBeVisible()
  await expect(page.getByRole('button', { name: 'remove family: Citrus' })).toBeVisible()
  await expect(page.getByText('no neighbours to compare yet.')).toBeVisible()
  await page.getByRole('button', { name: 'remove family: Citrus' }).click()
  await expect(page.getByRole('link', { name: 'Explorer' })).toBeVisible()
})
