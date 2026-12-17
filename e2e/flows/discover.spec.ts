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

test('typed text becomes editable chips, and unknown words are listed', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/discover')
  await expect(page.getByText('start from a perfume')).toBeVisible()

  const box = page.getByRole('searchbox', { name: 'Describe what you want' })
  await box.fill('like aventus but less woody, office-safe')
  await box.press('Enter')

  await expect(page).toHaveURL(/like=aventus-creed/)
  await expect(page).toHaveURL(/less=%5B%22woody%22%5D/)
  await expect(page.getByRole('heading', { name: 'like Aventus' })).toBeVisible()
  const adjustments = page.getByRole('group', { name: 'your adjustments' })
  await expect(adjustments).toContainText('interpreted as')
  await expect(adjustments.getByRole('button', { name: 'remove less woody' })).toBeVisible()
  await expect(page.getByText('didn’t understand: “office”, “safe”')).toBeVisible()
  await expect(box).toHaveValue('like aventus but less woody, office-safe')

  await adjustments.getByRole('button', { name: 'remove less woody' }).click()
  await expect(page).not.toHaveURL(/less=/)
  await expect(page.getByRole('heading', { name: 'like Aventus' })).toBeVisible()
})

test('a parse that lands after a chip edit does not undo the edit', async ({ page, backend }) => {
  await backend.signIn(page)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/search/parse**', async (route) => {
    await held
    await route.fallback()
  })
  await page.goto('/discover?like=aventus-creed')
  await expect(page.getByRole('heading', { name: 'like Aventus' })).toBeVisible()

  const box = page.getByRole('searchbox', { name: 'Describe what you want' })
  await box.fill('like colonia')
  await box.press('Enter')
  await expect(page.getByRole('button', { name: 'reading…' })).toBeVisible()
  await page.getByRole('button', { name: 'summer', exact: true }).click()
  await expect(page).toHaveURL(/season=summer/)

  release()
  await expect(page.getByRole('button', { name: 'search', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/like=aventus-creed/)
  await expect(page).toHaveURL(/season=summer/)
  await expect(page).not.toHaveURL(/q=/)
})

test('a mood word becomes a removable vibe that names the accords it pushed', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto('/discover')
  const box = page.getByRole('searchbox', { name: 'Describe what you want' })
  await box.fill('something mysterious and gloomy for winter nights')
  await box.press('Enter')

  await expect(page).toHaveURL(/vibe=/)
  await expect(page.getByText(/matched vibe: mysterious \(/)).toBeVisible()
  await expect(page.getByText('didn’t understand: “gloomy”')).toBeVisible()
  const adjustments = page.getByRole('group', { name: 'your adjustments' })
  await adjustments.getByRole('button', { name: 'remove vibe mysterious' }).click()
  await expect(page).not.toHaveURL(/vibe=/)
  await expect(page.getByText(/matched vibe/)).toHaveCount(0)
})
