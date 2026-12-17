import type { Page } from '@playwright/test'
import { AVENTUS } from '../support/fixtures'
import { seedSizedMap } from '../support/map-fixtures'
import { expect, test } from '../support/backend'

const FILLER = 800
const FRAME_BUDGET_MS = 1000 / 60

interface FrameStats {
  frames: number
  p50: number
  p95: number
  worst: number
  overBudget: number
}

async function startFrameLog(page: Page) {
  await page.evaluate(() => {
    const log: number[] = []
    ;(window as unknown as { frameLog: number[] }).frameLog = log
    const tick = (now: number) => {
      log.push(now)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

async function stopFrameLog(page: Page): Promise<FrameStats> {
  const stamps = await page.evaluate(() => (window as unknown as { frameLog: number[] }).frameLog)
  const gaps = stamps.slice(1).map((t, i) => t - (stamps[i] ?? t))
  const sorted = [...gaps].sort((a, b) => a - b)
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0
  return {
    frames: gaps.length,
    p50: at(0.5),
    p95: at(0.95),
    worst: sorted.at(-1) ?? 0,
    overBudget: gaps.filter((g) => g > FRAME_BUDGET_MS * 1.5).length,
  }
}

async function panAndZoom(page: Page) {
  const box = await page.getByRole('application', { name: /^Scent map of/ }).boundingBox()
  if (!box) throw new Error('scent map has no bounding box')
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2

  await page.mouse.move(cx, cy)
  await page.keyboard.down('Control')
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -40)
  await page.keyboard.up('Control')

  await page.mouse.down()
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2
    await page.mouse.move(cx + Math.cos(angle) * 150, cy + Math.sin(angle) * 80)
  }
  await page.mouse.up()
}

const dots = (page: Page) => page.locator('[role=application] circle')

test.beforeEach(async ({ page, backend }) => {
  const map = seedSizedMap(FILLER)
  backend.seedWardrobe(AVENTUS, 'owned')
  await backend.signIn(page)
  await page.route('**/api/map', (route) => route.fulfill({ json: map }))
  await page.goto('/map')
  // one circle per perfume, plus the ring of the wardrobe dot
  await expect(dots(page)).toHaveCount(map.points.length + 1, { timeout: 15_000 })
})

for (const throttle of [1, 4]) {
  test(`pan and zoom a seed-sized map at ${throttle}× CPU`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    await startFrameLog(page)
    await panAndZoom(page)
    const stats = await stopFrameLog(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })

    console.log(`${throttle}× CPU`, JSON.stringify(stats))
    await test.info().attach(`frames-${throttle}x.json`, { body: JSON.stringify(stats, null, 2) })
    expect(stats.frames).toBeGreaterThan(30)
    await expect(page.locator('[role=application] svg > g')).toHaveAttribute(
      'transform',
      /scale\((?!1\))/,
    )
  })
}
