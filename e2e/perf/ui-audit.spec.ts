import type { Page } from '@playwright/test'
import { expect, test } from '../support/backend'
import {
  EXTRAIT,
  LONG,
  MANY_NOTES,
  ONE_LETTER,
  WORST_CASE,
  worstSimilar,
} from '../support/worst-case-fixtures'

// Worst-case screenshots for the UI audit. AUDIT_STAGE=before|after names the folder, so
// the same spec captures the baseline on master and the result on the branch.
// e2e/tsconfig has no node types, so the env is read through globalThis.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
const STAGE = env?.['AUDIT_STAGE'] ?? 'after'
const OUT = `docs/evidence/ui-audit/${STAGE}`

test.use({ catalogue: { perfumes: WORST_CASE } })

const list = (values: string[]) => encodeURIComponent(JSON.stringify(values))

async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `${OUT}/${name}.jpg`, fullPage: true, quality: 70 })
}

for (const [label, viewport] of [
  ['320', { width: 320, height: 720 }],
  ['1280', { width: 1280, height: 900 }],
] as const) {
  test(`worst case ${label}`, async ({ page, backend }) => {
    test.setTimeout(90_000)
    await page.setViewportSize(viewport)
    WORST_CASE.forEach((p, i) => {
      backend.seedWardrobe(p, i % 3 === 0 ? 'wishlist' : 'owned')
      backend.seedRating(p, i % 2 === 0 ? 2 : -1)
    })
    for (let i = 0; i < 12; i++) backend.seedWear(LONG, 'winter', 'evening')
    backend.seedWear(EXTRAIT, null, null)
    await backend.signIn(page)
    // The real Google fonts, so the shots show the faces users get, not the mock's fallback.
    await page.route(
      (url) => url.hostname.startsWith('fonts.g'),
      (route) => route.continue(),
    )
    await page.route('**/api/similarity?**', (route) => {
      const base = new URL(route.request().url()).searchParams.get('base') ?? ''
      return route.fulfill({ json: worstSimilar(base) })
    })

    for (const perfume of [LONG, MANY_NOTES, ONE_LETTER]) {
      await page.goto(`/perfume/${perfume.api.slug}`)
      await expect(page.getByRole('heading', { level: 1, name: perfume.api.name })).toBeVisible()
      await expect(page.getByText(/^Similar/)).toBeVisible()
      await shoot(page, `detail-${perfume.api.slug}-${label}`)
    }

    await page.goto('/search?q=parfum')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText(/found|showing/)).toBeVisible()
    await shoot(page, `search-${label}`)

    await page.goto(
      `/discover?like=${EXTRAIT.api.slug}&more=${list(['warm spicy'])}` +
        `&less=${list(['sweet'])}&season=winter&time=night&family=amber`,
    )
    await expect(page.getByRole('heading', { level: 1, name: /^like / })).toBeVisible()
    await shoot(page, `discover-${label}`)

    await page.goto('/wardrobe')
    await expect(page.getByText(`${WORST_CASE.length} perfumes`)).toBeVisible()
    await shoot(page, `wardrobe-${label}`)

    await page.goto('/onboarding')
    await expect(page.getByRole('radiogroup').first()).toBeVisible()
    await shoot(page, `onboarding-${label}`)

    await page.goto('/profile')
    await expect(page.getByRole('heading', { level: 1, name: 'Your taste' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'drawn to' })).toBeVisible()
    await shoot(page, `profile-${label}`)
  })
}
