import { expect, test } from '../support/backend'

test('the first Tab offers a skip link that moves focus to the main content', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

test('text fields show the shared focus ring when reached by keyboard', async ({
  page,
  backend,
}) => {
  await backend.signIn(page)
  await page.goto('/discover')
  const fields = [
    page.getByRole('combobox', { name: 'Search perfumes by name or brand' }),
    page.getByRole('searchbox', { name: 'Describe what you want' }),
  ]
  for (const field of fields) {
    await field.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS('outline-style', 'solid')
    await expect(field).toHaveCSS('outline-width', '2px')
  }
})
