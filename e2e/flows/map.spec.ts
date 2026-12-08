import { AVENTUS } from '../support/fixtures'
import { MAP } from '../support/map-fixtures'
import { expect, test } from '../support/backend'

const { slug, name } = AVENTUS.api

test('the map places every corpus perfume and rings the wardrobe ones', async ({
  page,
  backend,
}) => {
  backend.seedWardrobe(AVENTUS, 'owned')
  await backend.signIn(page)
  await page.goto('/map')

  const plot = page.getByRole('img', { name: /^Scent map of \d+ perfumes/ })
  await expect(plot).toHaveAccessibleName(new RegExp(`^Scent map of ${MAP.points.length} perfumes`))
  await expect(plot.locator('circle')).toHaveCount(MAP.points.length + 1)
  await expect(page.getByText(`${MAP.points.length} perfumes`, { exact: false })).toContainText(
    'the ringed dot is yours',
  )

  const yours = page.getByRole('link', { name: `${name}, woods, in your wardrobe` })
  await yours.focus()
  await expect(page.getByText('Creed · woods · in your wardrobe')).toBeVisible()
  await yours.click()
  await expect(page).toHaveURL(new RegExp(`/perfume/${slug}$`))
})

test('a failing map read shows the error state', async ({ page, backend }) => {
  backend.fail('GET', 'api/map')
  await backend.signIn(page)
  await page.goto('/map')

  await expect(page.getByRole('alert')).toContainText('the map could not load perfumes')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('your wardrobe')
})
