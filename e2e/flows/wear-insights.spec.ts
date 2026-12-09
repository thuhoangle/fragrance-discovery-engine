import { expect, test } from '../support/backend'
import { CITRUS, WOODY } from '../support/profile-fixtures'

const [colonia, neroli] = CITRUS
const [santal, oudWood] = WOODY

test('wear patterns wait for 10 logged wears', async ({ page, backend }) => {
  for (let i = 0; i < 4; i++) backend.seedWear(colonia!, 'summer', 'work')
  await backend.signIn(page)
  await page.goto('/profile')

  const wears = page.getByRole('region', { name: 'your wears' })
  await expect(wears).toContainText('log 6 more wears')
  await expect(wears).toContainText('You have 4.')
  await expect(wears.getByRole('listitem')).toHaveCount(0)
})

test('season and occasion patterns name the perfumes behind them', async ({ page, backend }) => {
  for (let i = 0; i < 4; i++) backend.seedWear(colonia!, 'summer', 'work')
  for (let i = 0; i < 2; i++) backend.seedWear(neroli!, 'summer', 'everyday')
  for (let i = 0; i < 4; i++) backend.seedWear(oudWood!, 'winter', 'evening')
  for (let i = 0; i < 2; i++) backend.seedWear(santal!, 'winter', 'evening')
  await backend.signIn(page)
  await page.goto('/profile')

  const wears = page.getByRole('region', { name: 'your wears' })
  const summer = wears.getByRole('listitem').filter({ hasText: 'in summer you reach for citrus' })
  await expect(summer).toContainText('6 of 6 wears, against 50% of all your wears')
  await expect(summer.getByRole('link', { name: colonia!.api.name })).toBeVisible()

  const evening = wears.getByRole('listitem').filter({ hasText: 'in the evening you mostly wear' })
  await expect(evening.getByRole('link', { name: oudWood!.api.name })).toBeVisible()
  await expect(evening).toContainText('4 of 6 wears')
  // 'work' has 4 wears, below the 5 a bucket needs.
  await expect(wears).not.toContainText('at work')
})

test('a failed insights request says so without hiding the rest', async ({ page, backend }) => {
  backend.fail('POST', 'api/insights')
  await backend.signIn(page)
  await page.goto('/profile')
  await expect(page.getByRole('region', { name: 'your wears' })).toContainText(
    'wear patterns unavailable',
  )
  await expect(page.getByRole('heading', { name: 'rate 8 more perfumes' })).toBeVisible()
})

test('reads every wear past the 1000-row page', async ({ page, backend }) => {
  for (let i = 0; i < 1001; i++) backend.seedWear(colonia!, 'summer', 'work')
  await backend.signIn(page)
  await page.goto('/profile')

  await expect(page.getByRole('region', { name: 'your wears' })).toContainText(
    'in summer you mostly wear Colonia1001 of 1001 wears',
  )
  const pages = backend.requests.filter(
    (r) => r.target === 'rest/wear_logs' && r.params.get('select')?.startsWith('worn_at,season'),
  )
  expect(pages.map((r) => r.params.get('offset'))).toEqual(['0', '1000'])
})
