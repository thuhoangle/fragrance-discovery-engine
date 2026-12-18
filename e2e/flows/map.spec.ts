import { AVENTUS } from '../support/fixtures'
import { MAP } from '../support/map-fixtures'
import type { Locator, Page } from '@playwright/test'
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
  // The eased step takes 250ms; the reduced one finishes on the next frame.
  await expect(page.locator('[role=application] svg > g')).toHaveAttribute(
    'transform',
    /scale\(1\.6\)$/,
    { timeout: 100 },
  )
})

test('zooming from the keyboard lands at once, without the button ease', async ({ page }) => {
  await page.getByRole('application', { name: /^Scent map of/ }).focus()
  await page.keyboard.press('+')
  await expect(page.locator('[role=application] svg > g')).toHaveAttribute(
    'transform',
    /scale\(1\.6\)$/,
    { timeout: 100 },
  )
})

test('a failing map read shows the error state', async ({ page, backend }) => {
  backend.fail('GET', 'api/map')
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('the map could not load perfumes')
})

type TouchType = 'touchStart' | 'touchMove' | 'touchEnd'

async function touchDriver(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  return (type: TouchType, points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id })),
    })
}

async function centerOf(plot: Locator) {
  await plot.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const box = await plot.boundingBox()
  if (!box) throw new Error('the map has no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY)

test.describe('touch, settled zoom', () => {
  // The zoom button eases for 250 ms; reduced motion lands it at once so the read is settled.
  test.use({ reducedMotion: 'reduce' })

  test('one finger scrolls the page and two fingers zoom the map', async ({ page }, info) => {
    test.skip(!info.project.name.includes('mobile'), 'touch only')
    const plot = page.locator('[role=application] svg')
    const touch = await touchDriver(page)
    const transform = () => plot.locator('g').first().getAttribute('transform')
    // Zoomed in, a one-finger drag could pan; at scale 1 the map has nowhere to go.
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(transform).toMatch(/scale\((?!1\))/)
    const before = await transform()

    const { x, y } = await centerOf(plot)
    const scrolled = await scrollY(page)
    await touch('touchStart', [{ x, y }])
    for (let step = 1; step <= 8; step++) await touch('touchMove', [{ x, y: y - step * 25 }])
    await touch('touchEnd', [])
    await expect.poll(() => scrollY(page)).toBeGreaterThan(scrolled)
    expect(await transform()).toBe(before)

    // Wait out any fling so the pinch lands on the map.
    let last = -1
    await expect.poll(async () => last === (last = await scrollY(page))).toBe(true)
    const mid = await centerOf(plot)
    await touch('touchStart', [{ x: mid.x - 20, y: mid.y }, { x: mid.x + 20, y: mid.y }])
    for (let step = 1; step <= 8; step++) {
      const spread = 20 + step * 10
      await touch('touchMove', [{ x: mid.x - spread, y: mid.y }, { x: mid.x + spread, y: mid.y }])
    }
    await touch('touchEnd', [])
    await expect.poll(transform).not.toBe(before)
  })

  test('a third finger taking over a pinch does not jump the zoom', async ({ page }, info) => {
    test.skip(!info.project.name.includes('mobile'), 'touch only')
    const plot = page.locator('[role=application] svg')
    await centerOf(plot)
    const scale = async () => {
      const value = await plot.locator('g').first().getAttribute('transform')
      return Number(value?.match(/scale\(([\d.]+)/)?.[1] ?? 1)
    }
    // CDP can't lift one finger of several, so these events are built by hand.
    type Finger = [id: number, dx: number, dy: number]
    const fire = (type: string, fingers: Finger[]) =>
      plot.evaluate(
        (svg, { type, fingers }) => {
          const box = svg.getBoundingClientRect()
          const cx = box.left + box.width / 2
          const cy = box.top + box.height / 2
          const touches = fingers.map(
            ([identifier, dx, dy]) =>
              new Touch({ identifier, target: svg, clientX: cx + dx, clientY: cy + dy }),
          )
          svg.dispatchEvent(new TouchEvent(type, { touches, cancelable: true, bubbles: true }))
        },
        { type, fingers },
      )
    await fire('touchstart', [[0, -20, 0], [1, 20, 0]])
    await fire('touchmove', [[0, -60, 0], [1, 60, 0]])
    const pinched = await scale()
    expect(pinched).toBeGreaterThan(2)
    // A third finger lands away from the pair, then the first one lifts.
    await fire('touchstart', [[0, -60, 0], [1, 60, 0], [2, 140, 100]])
    await fire('touchend', [[1, 60, 0], [2, 140, 100]])
    await fire('touchmove', [[1, 61, 0], [2, 140, 100]])
    expect(await scale()).toBeCloseTo(pinched, 1)
  })
})

test('a swipe right after a zoom button still scrolls the page', async ({ page }, info) => {
  test.skip(!info.project.name.includes('mobile'), 'touch only')
  const plot = page.locator('[role=application] svg')
  const touch = await touchDriver(page)
  const { x, y } = await centerOf(plot)
  // No reduced motion here: the swipe lands inside the zoom button's 250 ms ease.
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const scrolled = await scrollY(page)
  await touch('touchStart', [{ x, y }])
  for (let step = 1; step <= 8; step++) await touch('touchMove', [{ x, y: y - step * 25 }])
  await touch('touchEnd', [])
  await expect.poll(() => scrollY(page)).toBeGreaterThan(scrolled)
})
