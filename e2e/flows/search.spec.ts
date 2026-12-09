import { expect, test } from '../support/backend'

test('typing a name with a typo suggests the perfume and Enter opens it', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/wardrobe')

  const search = page.getByRole('combobox', { name: 'Search perfumes by name or brand' })
  await search.fill('santl 33')
  const options = page.getByRole('listbox', { name: 'Matching perfumes' }).getByRole('option')
  await expect(options.first()).toContainText('Santal 33')

  await search.press('ArrowDown')
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await search.press('Enter')
  await expect(page).toHaveURL(/\/perfume\/santal-33-le-labo$/)
  await expect(search).toHaveValue('')
})

test('clicking a suggestion opens that perfume', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/wardrobe')

  await page.getByRole('combobox', { name: 'Search perfumes by name or brand' }).fill('tom ford')
  await page.getByRole('option', { name: /Oud Wood/ }).click()
  await expect(page).toHaveURL(/\/perfume\/oud-wood-tom-ford$/)
})

test('Enter without a highlighted row opens the results page', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/wardrobe')

  const search = page.getByRole('combobox', { name: 'Search perfumes by name or brand' })
  await search.fill('diptyque')
  await expect(page.getByRole('option').first()).toBeVisible()
  await search.press('Enter')

  await expect(page).toHaveURL(/\/search\?q=diptyque$/)
  await expect(page.getByRole('heading', { name: '“diptyque”' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tam Dao' })).toBeVisible()
})

test("Explore's family link lists that family's perfumes", async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/')

  await page.getByText('see perfumes in woods →').click()
  await expect(page).toHaveURL(/\/search\?family=woods$/)
  await expect(page.getByRole('heading', { name: 'Woods perfumes' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Santal 33' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Angel' })).toHaveCount(0)
})

test('a query with no match says so', async ({ page, backend }) => {
  await backend.signIn(page)
  await page.goto('/search?q=xqzvw')
  await expect(page.getByText('no perfume matches that')).toBeVisible()
})

test('signed out, the header has no search box and the page asks to sign in', async ({ page }) => {
  await page.goto('/search?q=santal')
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByText('sign in to search perfumes')).toBeVisible()
})
