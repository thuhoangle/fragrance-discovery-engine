import { MAP_DETAILS } from '../support/map-fixtures'
import { expect, test } from '../support/backend'

const [SEA, AMBER] = MAP_DETAILS as [(typeof MAP_DETAILS)[number], (typeof MAP_DETAILS)[number]]

test.beforeEach(async ({ backend, page }) => {
  await backend.signIn(page)
})

test('sets two perfumes side by side: positions, shared and one-sided accords, notes', async ({
  page,
}) => {
  await page.goto(`/compare?a=${SEA.slug}&b=${AMBER.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    `${SEA.name} and ${AMBER.name}, side by side`,
  )

  const where = page.getByRole('region', { name: 'where they sit' })
  await expect(where.getByText(`${AMBER.name} is much warmer`)).toBeVisible()
  await expect(where.getByText(`${AMBER.name} is much more skin-like`)).toBeVisible()

  const accords = page.getByRole('region', { name: /^accords/ })
  await expect(accords.getByRole('heading')).toHaveText('accords · 1 shared, 5 on one side')
  await expect(accords.getByText('woody: in both')).toBeAttached()
  await expect(accords.getByText(`aquatic: only in ${SEA.name}`)).toBeAttached()
  await expect(accords.getByText(`animal: only in ${AMBER.name}`)).toBeAttached()

  const notes = page.getByRole('region', { name: 'notes' })
  await expect(notes).toContainText('Rose / Turkish Rose · Musk')
  await expect(notes).toContainText('Bergamot · Sea Salt')
  await expect(notes).toContainText('Saffron · Amber')
})

test('with one side chosen, the picker finds the other by name and fills it in', async ({
  page,
}) => {
  await page.goto(`/compare?a=${SEA.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`compare ${SEA.name} with…`)
  await page.getByLabel('find a perfume by name or house').fill('amber sk')
  await page.getByRole('button', { name: new RegExp(AMBER.name) }).click()
  await expect(page).toHaveURL(new RegExp(`/compare\\?a=${SEA.slug}&b=${AMBER.slug}$`))
  await expect(page.getByRole('region', { name: 'where they sit' })).toBeVisible()
})

test('a perfume that fails to load says so', async ({ page, backend }) => {
  backend.fail('GET', `api/perfumes/${AMBER.slug}`)
  await page.goto(`/compare?a=${SEA.slug}&b=${AMBER.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('comparison unavailable')
})

test('the same perfume on both sides asks for a second one', async ({ page }) => {
  await page.goto(`/compare?a=${SEA.slug}&b=${SEA.slug}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`compare ${SEA.name} with…`)
})
