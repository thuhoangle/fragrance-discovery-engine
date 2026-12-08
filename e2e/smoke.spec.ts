import { test, expect } from '@playwright/test'

// M0 smoke: app boots, the shell + router hold up, every screen renders, and
// navigation works. These must pass with NO Supabase env set (the sign-in card
// shows its honest "not configured" state) so CI stays green without secrets.

test.describe('app shell', () => {
  test('boots on / with the brand and nav', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Fragrance Discovery', { exact: false })).toBeVisible()
    for (const label of ['Explore', 'Onboarding', 'Wardrobe', 'The map', 'System']) {
      await expect(page.getByRole('link', { name: label })).toBeVisible()
    }
  })
})

test.describe('routes render', () => {
  test('each route paints a level-1 heading', async ({ page }) => {
    const routes = ['/', '/onboarding', '/wardrobe', '/map', '/system', '/perfume/aventus-creed']
    for (const route of routes) {
      await page.goto(route)
      await expect(page).toHaveURL(new RegExp(`${route}/?$`))
      await expect(page.locator('h1').first()).toBeVisible()
    }
  })
})

test.describe('navigation', () => {
  test('the nav links move between screens', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Onboarding' }).click()
    await expect(page).toHaveURL(/\/onboarding$/)
    await expect(page.getByText('your scent identity')).toBeVisible()
    await page.getByRole('link', { name: 'The map' }).click()
    await expect(page).toHaveURL(/\/map$/)
  })
})

test.describe('onboarding', () => {
  test('renders the rating tracker and the sign-in card', async ({ page }) => {
    await page.goto('/onboarding')
    await expect(page.getByText(/onboarding · \d\d \/ 08 rated/)).toBeVisible()
    await expect(page.getByText('your scent identity')).toBeVisible()
    await expect(page.getByText('your bloom')).toBeVisible()
  })

  test('asks for sign-in before loading the starter scents', async ({ page }) => {
    await page.goto('/onboarding')
    await expect(page.getByRole('heading', { level: 1, name: 'sign in to start' })).toBeVisible()
  })
})

test.describe('map', () => {
  test('asks for sign-in before placing perfumes', async ({ page }) => {
    await page.goto('/map')
    await expect(page.getByText('sign in to see perfumes on the map.')).toBeVisible()
    await expect(page.getByText('Skin & Musk')).toBeVisible()
  })
})

test.describe('perfume detail', () => {
  test('opens by slug and says so honestly when the API cannot answer', async ({ page }) => {
    await page.goto('/perfume/aventus-creed')
    await expect(page).toHaveURL(/\/perfume\/aventus-creed$/)
    // CI runs without the API or a session, so the screen must land on its error state.
    await expect(page.getByRole('heading', { level: 1, name: 'perfume unavailable' })).toBeVisible({
      timeout: 15_000,
    })
  })
})

test.describe('wardrobe', () => {
  test('asks for sign-in before reading the wardrobe', async ({ page }) => {
    await page.goto('/wardrobe')
    await expect(page.getByRole('heading', { level: 1, name: 'Wardrobe' })).toBeVisible()
    await expect(page.getByText('sign in to see your wardrobe')).toBeVisible()
  })
})
