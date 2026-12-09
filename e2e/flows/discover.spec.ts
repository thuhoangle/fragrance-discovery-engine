import { expect, test } from '../support/backend'

test('"like this, but less woody" reranks the results and the chip undoes it', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto('/perfume/aventus-creed')
  await page.getByRole('link', { name: 'like this, but… →' }).click()

  await expect(page).toHaveURL(/\/discover\?like=aventus-creed$/)
  await expect(page.getByRole('heading', { name: 'like Aventus' })).toBeVisible()
  const results = page.getByRole('list').last().getByRole('listitem')
  await expect(results.first()).toBeVisible()
  const before = await results.first().getByRole('link').textContent()

  await page.getByRole('group', { name: 'less of' }).getByRole('button', { name: 'less woody' }).click()
  await expect(page).toHaveURL(/less=/)
  const adjustments = page.getByRole('group', { name: 'your adjustments' })
  await expect(adjustments.getByRole('button', { name: 'remove less woody' })).toBeVisible()
  await expect(results.first()).toContainText('no woody')
  await expect(results.first().getByRole('link')).not.toHaveText(before ?? '')

  await adjustments.getByRole('button', { name: 'remove less woody' }).click()
  await expect(page).toHaveURL(/\/discover\?like=aventus-creed$/)
  await expect(results.first().getByRole('link')).toHaveText(before ?? '')
})

test('a season toggle lands in the URL and shows as an adjustment', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/discover?like=aventus-creed')

  await page.getByRole('button', { name: 'summer', exact: true }).click()
  await expect(page).toHaveURL(/season=summer/)
  await expect(page.getByRole('button', { name: 'summer', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(
    page.getByRole('group', { name: 'your adjustments' }).getByRole('button', { name: 'remove summer' }),
  ).toBeVisible()
})

test('an accord the corpus does not know is reported, not silently dropped', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto('/discover?like=aventus-creed&more=longevity')
  await expect(page.getByRole('status')).toContainText('can’t search by longevity')
  await expect(page.getByRole('heading', { name: 'like Aventus' })).toBeVisible()
})

test('an unknown anchor says so', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/discover?like=xqzvw')
  await expect(page.getByText('no perfume called “xqzvw”')).toBeVisible()
})
