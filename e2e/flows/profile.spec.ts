import { expect, test } from '../support/backend'
import { AVENTUS } from '../support/fixtures'
import { CITRUS, GOURMAND, WOODY } from '../support/profile-fixtures'

test('the profile stays quiet below 8 ratings and counts down', async ({ page, backend }) => {
  WOODY.forEach((perfume) => backend.seedRating(perfume, 2))
  backend.seedWardrobe(CITRUS[0]!, 'wishlist')
  await backend.signIn(page)
  await page.goto('/profile')

  // The wishlist shapes the taste but does not count toward the 8.
  await expect(page.getByRole('heading', { name: 'rate 3 more perfumes' })).toBeVisible()
  await expect(page.getByText('You have 5.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'drawn to' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: /for you/ })).toHaveCount(0)
})

test("three new ratings move the profile, citing the user's own perfumes", async ({
  page,
  backend,
}) => {
  WOODY.forEach((perfume) => backend.seedRating(perfume, 2))
  GOURMAND.forEach((perfume) => backend.seedRating(perfume, -2))
  await backend.signIn(page)
  await page.goto('/profile')

  const drawnTo = page.getByRole('region', { name: 'drawn to' })
  const steerAway = page.getByRole('region', { name: 'steer away from' })
  await expect(drawnTo.getByRole('listitem').first()).toContainText('woody')
  await expect(drawnTo.getByRole('link', { name: 'Santal 33' }).first()).toBeVisible()
  await expect(drawnTo).not.toContainText('citrus')
  await expect(steerAway).toContainText('gourmand')
  await expect(steerAway.getByRole('link', { name: 'Angel' }).first()).toBeVisible()

  for (const { api } of CITRUS) {
    await page.goto(`/perfume/${api.slug}`)
    const love = page
      .getByRole('radiogroup', { name: `Rate ${api.name}` })
      .getByRole('radio', { name: 'LOVE', exact: true })
    await love.click()
    await expect(love).toHaveAttribute('aria-checked', 'true')
  }

  await page.getByRole('link', { name: 'Profile', exact: true }).click()
  const citrus = drawnTo.getByRole('listitem').filter({ hasText: 'citrus' })
  await expect(citrus).toBeVisible()
  for (const { api } of CITRUS) {
    await expect(citrus.getByRole('link', { name: api.name })).toBeVisible()
  }
  await expect(citrus).toContainText('(love)')

  const posts = backend.requests.filter((r) => r.target === 'api/profile')
  const last = posts.at(-1)?.body as { ratings: unknown[] } | undefined
  expect(last?.ratings).toHaveLength(11)
})

test('signed out, the profile asks for a sign-in', async ({ page }) => {
  await page.goto('/profile')
  await expect(page.getByText('sign in to see your taste')).toBeVisible()
})

test('a failed profile request says so', async ({ page, backend }) => {
  backend.fail('POST', 'api/profile')
  await backend.signIn(page)
  await page.goto('/profile')
  await expect(page.getByRole('alert')).toContainText('profile unavailable')
  await expect(page.getByRole('alert').getByRole('button', { name: 'try again' })).toBeVisible()
})

test('with only dislikes, the profile shows what to steer away from and no empty list', async ({
  page,
  backend,
}) => {
  ;[...WOODY, ...GOURMAND].forEach((perfume) => backend.seedRating(perfume, -2))
  await backend.signIn(page)
  await page.goto('/profile')
  await expect(page.getByRole('region', { name: 'steer away from' })).toContainText('woody')
  await expect(page.getByRole('region', { name: 'drawn to' })).toHaveCount(0)
})

test('for you lists unrated perfumes, explained by the perfumes the user loves', async ({
  page,
  backend,
}) => {
  WOODY.forEach((perfume) => backend.seedRating(perfume, 2))
  GOURMAND.forEach((perfume) => backend.seedRating(perfume, -2))
  backend.seedWardrobe(CITRUS[0]!, 'wishlist')
  await backend.signIn(page)
  await page.goto('/profile')

  const forYou = page.getByRole('region', { name: /for you/ })
  const rows = forYou.getByRole('listitem')
  // Aventus and the two citrus perfumes not on the wishlist; nothing rated or wishlisted.
  await expect(rows).toHaveCount(3)
  const titles = await rows.evaluateAll((items) =>
    items.map((item) => item.querySelector('a')?.textContent ?? ''),
  )
  expect(titles.sort()).toEqual(["Eau d'Orange Verte", 'Aventus', 'Neroli Portofino'].sort())

  const aventus = rows.filter({ has: page.getByRole('link', { name: 'Aventus', exact: true }) })
  await expect(aventus).toContainText('because you love')
  const cited = (await aventus.getByRole('link').allTextContents()).slice(1)
  expect(cited.length).toBeGreaterThan(0)
  expect(cited.every((name) => WOODY.some((p) => p.api.name === name))).toBe(true)
})

test('for you leaves out a perfume already in the wardrobe', async ({ page, backend }) => {
  WOODY.forEach((perfume) => backend.seedRating(perfume, 2))
  GOURMAND.forEach((perfume) => backend.seedRating(perfume, -2))
  backend.seedWardrobe(AVENTUS, 'owned')
  await backend.signIn(page)
  await page.goto('/profile')

  const forYou = page.getByRole('region', { name: /for you/ })
  await expect(forYou.getByRole('listitem')).toHaveCount(3)
  await expect(forYou.getByRole('link', { name: 'Aventus', exact: true })).toHaveCount(0)
})
