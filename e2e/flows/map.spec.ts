import { AVENTUS } from '../support/fixtures'
import { MAP } from '../support/map-fixtures'
import { expect, test } from '../support/backend'

const { slug, name } = AVENTUS.api

test.beforeEach(async ({ page, backend }) => {
  backend.seedWardrobe(AVENTUS, 'owned')
  await backend.signIn(page)
  await page.goto('/map')
  // The plot sizes itself after mount: wait for the dots before pointing at them. One run in
  // ~40 took over 5 s to draw them (cause not pinned down), hence the longer wait.
  await expect(page.locator('[role=application] circle')).toHaveCount(MAP.points.length + 1, {
    timeout: 15_000,
  })
})

test('places every perfume and rings the wardrobe one', async ({ page }) => {
  const map = page.getByRole('application', { name: /^Scent map of/ })
  await expect(map).toHaveAccessibleName(new RegExp(`^Scent map of ${MAP.points.length} perfumes`))
  // one circle per perfume, plus the outer ring of the one wardrobe dot
  await expect(map.locator('circle')).toHaveCount(MAP.points.length + 1)
  await expect(page.getByText(`${MAP.points.length} perfumes ·`)).toContainText(
    'the ringed dot is yours',
  )
})

test('arrow keys start on the wardrobe dot, move on, and enter opens the perfume', async ({
  page,
}) => {
  const map = page.getByRole('application', { name: /^Scent map of/ })
  await map.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText(`${name} by Creed, woods, in your wardrobe`)).toBeAttached()

  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^(Sea Salt|Lime Skin) by E2E House/)).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: /^open / })).toBeHidden()

  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/perfume/${slug}$`))
})

test('"yours on the map" pins the perfume card with a link to it', async ({ page }) => {
  await page.getByRole('button', { name: new RegExp(`^${name}\\s*, in your wardrobe, show on the map$`) }).click()
  await page.getByRole('link', { name: `open ${name} →` }).click()
  await expect(page).toHaveURL(new RegExp(`/perfume/${slug}$`))
})

test('the pinned card starts a comparison with that perfume', async ({ page }) => {
  await page.getByRole('button', { name: new RegExp(`^${name}\\s*, in your wardrobe, show on the map$`) }).click()
  await page.getByRole('link', { name: `compare ${name} with another perfume` }).click()
  await expect(page).toHaveURL(new RegExp(`/compare\\?a=${slug}$`))
  await expect(page.getByRole('heading', { name: `compare ${name} with…` })).toBeVisible()
})

test('clicking empty space lists what lives nearby, and says so when nothing does', async ({
  page,
}) => {
  const map = page.getByRole('application', { name: /^Scent map of/ })
  await map.scrollIntoViewIfNeeded()
  const box = await map.boundingBox()
  if (!box) throw new Error('map not laid out')
  // Sea Salt is the freshest and soapiest point: the bottom-left corner, 18px in.
  await page.mouse.click(box.x + 38, box.y + box.height - 34)
  const panel = page.getByRole('region', { name: 'Perfumes in the chosen region' })
  await expect(panel).toContainText('1 perfume here')
  await expect(panel.getByRole('link', { name: /Sea Salt/ })).toBeVisible()

  await panel.getByRole('button', { name: 'close' }).click()
  await page.mouse.click(box.x + box.width / 4, box.y + box.height / 4)
  await expect(panel).toContainText('nothing here yet')
})

test('zoom buttons zoom and reset', async ({ page }) => {
  const reset = page.getByRole('button', { name: 'reset' })
  await expect(reset).toBeDisabled()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(reset).toBeDisabled()
})

test('with reduced motion, a zoom step lands at once instead of easing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Zoom in' }).click()
  // The eased step takes 450ms; the reduced one finishes on the next frame.
  await expect(page.locator('[role=application] svg > g')).toHaveAttribute(
    'transform',
    /scale\(1\.6\)$/,
    { timeout: 250 },
  )
})

test('a failing map read shows the error state', async ({ page, backend }) => {
  backend.fail('GET', 'api/map')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('the map could not load perfumes')
})

test('on touch, one finger scrolls the page and two fingers zoom the map', async ({
  page,
}, info) => {
  test.skip(!info.project.name.includes('mobile'), 'touch only')
  // The zoom button eases for 450 ms; reduced motion lands it at once so the read is settled.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const plot = page.locator('[role=application] svg')
  const cdp = await page.context().newCDPSession(page)
  type TouchType = 'touchStart' | 'touchMove' | 'touchEnd'
  const touch = (type: TouchType, points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id })),
    })
  const transform = () => plot.locator('g').first().getAttribute('transform')
  // Zoomed in, a one-finger drag could pan; at scale 1 the map has nowhere to go.
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(transform).toMatch(/scale\((?!1\))/)
  const before = await transform()
  // Clicking the zoom button scrolls the page, so measure the map only once it sits in view.
  await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const box = await plot.boundingBox()
  if (!box) throw new Error('the map has no box')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2

  const scrolled = await page.evaluate(() => window.scrollY)
  await touch('touchStart', [{ x, y }])
  for (let step = 1; step <= 8; step++) await touch('touchMove', [{ x, y: y - step * 25 }])
  await touch('touchEnd', [])
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolled)
  expect(await transform()).toBe(before)

  await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const now = await plot.boundingBox()
  if (!now) throw new Error('the map has no box')
  const cy = now.y + now.height / 2
  await touch('touchStart', [{ x: x - 20, y: cy }, { x: x + 20, y: cy }])
  for (let step = 1; step <= 8; step++) {
    await touch('touchMove', [{ x: x - 20 - step * 10, y: cy }, { x: x + 20 + step * 10, y: cy }])
  }
  await touch('touchEnd', [])
  await expect.poll(transform).not.toBe(before)
})
