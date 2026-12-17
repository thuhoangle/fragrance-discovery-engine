import type { Page, Route } from '@playwright/test'
import { MAP_DETAILS } from '../support/map-fixtures'
import { AVENTUS } from '../support/fixtures'
import { CITRUS, GOURMAND, WOODY } from '../support/profile-fixtures'
import { expect, test, type MockBackend } from '../support/backend'

// Layout shifts on a slow, cold load. Data replies wait DATA_MS and the Google fonts are
// fetched for real after FONT_MS, so every late arrival lands after first paint, the way it
// does on a phone on Slow 4G. Each shift is recorded by the Layout Instability API and the
// report goes to stdout as markdown (e2e/tsconfig has no node types for fs).
const DATA_MS = 900
const FONT_MS = 1500
const SETTLE_MS = 2500

interface Shift {
  t: number
  value: number
  afterInput: boolean
  sources: { node: string; from: Box | null; to: Box | null }[]
}
interface Box {
  x: number
  y: number
  w: number
  h: number
}

declare global {
  interface Window {
    __shifts: Shift[]
  }
}

function observeShifts() {
  window.__shifts = []
  const name = (el: Element | null) => {
    const parts: string[] = []
    for (let i = 0; el && i < 3 && el !== document.body; i++, el = el.parentElement) {
      const cls = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 3) : []
      parts.unshift([el.tagName.toLowerCase(), ...cls].join('.'))
    }
    return parts.join(' > ')
  }
  const box = (r: DOMRectReadOnly | undefined) =>
    r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as unknown as {
      startTime: number
      value: number
      hadRecentInput: boolean
      sources?: { node?: Node; previousRect?: DOMRectReadOnly; currentRect?: DOMRectReadOnly }[]
    }[]) {
      window.__shifts.push({
        t: Math.round(entry.startTime),
        value: Number(entry.value.toFixed(4)),
        afterInput: entry.hadRecentInput,
        sources: (entry.sources ?? []).map((s) => ({
          node: name(s.node instanceof Element ? s.node : (s.node?.parentElement ?? null)),
          from: box(s.previousRect),
          to: box(s.currentRect),
        })),
      })
    }
  }).observe({ type: 'layout-shift', buffered: true })
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function slowDown(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith('/api/') || url.hostname.endsWith('.test'),
    async (route: Route) => {
      await sleep(DATA_MS)
      await route.fallback()
    },
  )
  await page.route(
    (url) => url.hostname.startsWith('fonts.g'),
    async (route: Route) => {
      await sleep(FONT_MS)
      await route.continue()
    },
  )
}

function seed(backend: MockBackend) {
  backend.seedWardrobe(AVENTUS, 'owned')
  ;[...WOODY, ...CITRUS].forEach((p) => backend.seedRating(p, 2))
  GOURMAND.forEach((p) => backend.seedRating(p, -2))
  WOODY.slice(0, 2).forEach((p) => backend.seedWardrobe(p, 'wishlist'))
  for (let i = 0; i < 3; i++) backend.seedWear(AVENTUS, 'winter', 'evening')
}

const [SEA, AMBER] = MAP_DETAILS as [(typeof MAP_DETAILS)[number], (typeof MAP_DETAILS)[number]]
const ROUTES = [
  '/',
  `/perfume/${AVENTUS.api.slug}`,
  `/discover?like=${AVENTUS.api.slug}`,
  '/search?q=tom%20ford',
  '/wardrobe',
  '/onboarding',
  '/profile',
  '/map',
  `/compare?a=${SEA.slug}&b=${AMBER.slug}`,
]

const cls = (shifts: Shift[]) => {
  let best = 0
  let sum = 0
  let start = -Infinity
  let last = -Infinity
  for (const s of shifts.filter((x) => !x.afterInput)) {
    if (s.t - last > 1000 || s.t - start > 5000) {
      sum = 0
      start = s.t
    }
    sum += s.value
    last = s.t
    best = Math.max(best, sum)
  }
  return Number(best.toFixed(4))
}

for (const [label, viewport] of [
  ['mobile', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
] as const) {
  test(`layout shift ${label}`, async ({ page, backend }) => {
    test.setTimeout(120_000)
    await page.setViewportSize(viewport)
    seed(backend)
    await backend.signIn(page)
    await page.addInitScript(observeShifts)
    await slowDown(page)
    const lines: string[] = [`# Layout shifts — ${label} ${viewport.width}px`, '']
    for (const route of ROUTES) {
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      await sleep(SETTLE_MS)
      const shifts = await page.evaluate(() => window.__shifts)
      lines.push(`## ${route} — CLS ${cls(shifts)}`, '')
      for (const s of shifts) {
        lines.push(`- ${s.t}ms ${s.value}${s.afterInput ? ' (after input)' : ''}`)
        for (const src of s.sources.slice(0, 4)) {
          const move = `${JSON.stringify(src.from)} → ${JSON.stringify(src.to)}`
          lines.push(`  - \`${src.node}\` ${move}`)
        }
      }
      lines.push('')
    }
    console.log(lines.join('\n'))
    expect(lines.length).toBeGreaterThan(ROUTES.length)
  })
}
