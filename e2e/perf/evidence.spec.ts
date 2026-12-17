import { AVENTUS } from '../support/fixtures'
import { MAP_DETAILS, seedSizedMap } from '../support/map-fixtures'
import { expect, test } from '../support/backend'

const OUT = 'docs/evidence/m4-map'
const [SEA, AMBER] = MAP_DETAILS as [(typeof MAP_DETAILS)[number], (typeof MAP_DETAILS)[number]]

for (const [label, viewport] of [
  ['desktop', { width: 1280, height: 900 }],
  ['mobile', { width: 375, height: 812 }],
] as const) {
  test(`evidence ${label}`, async ({ page, backend }) => {
    const map = seedSizedMap(800)
    await page.setViewportSize(viewport)
    backend.seedWardrobe(AVENTUS, 'owned')
    await backend.signIn(page)
    await page.route('**/api/map', (route) => route.fulfill({ json: map }))
    await page.goto('/map')
    const plot = page.getByRole('application', { name: /^Scent map of/ })
    await expect(plot.locator('circle')).toHaveCount(map.points.length + 1, { timeout: 15_000 })
    await page.screenshot({ path: `${OUT}/map-${label}.jpg`, fullPage: true, quality: 80 })

    await plot.focus()
    await page.keyboard.press('ArrowRight')
    const focused = `${AVENTUS.api.name} by Creed, woods, in your wardrobe`
    await expect(page.getByText(focused)).toBeAttached()
    await page.screenshot({ path: `${OUT}/map-focused-${label}.jpg`, fullPage: true, quality: 80 })

    await page.goto(`/compare?a=${SEA.slug}&b=${AMBER.slug}`)
    await expect(page.getByRole('region', { name: 'notes' })).toBeVisible()
    await page.screenshot({ path: `${OUT}/compare-${label}.jpg`, fullPage: true, quality: 80 })
  })
}
