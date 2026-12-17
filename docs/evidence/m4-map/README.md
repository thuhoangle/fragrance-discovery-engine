# M4 evidence: scent map and comparison

Captured 2026-12-09 on `master` at `ac9e761`, against the e2e mock backend (no production
reads). Re-run with:

```bash
PERF=1 pnpm exec playwright test --project=perf --workers=1
```

## Frame time, pan and zoom

`e2e/perf/map-frames.spec.ts` loads the map with 805 dots (the 5 fixture perfumes plus 800
seeded random ones; the live corpus has ~781 active perfumes), rings one wardrobe dot, then
zooms with 20 ctrl + wheel steps and pans along a 60-step ellipse while a
`requestAnimationFrame` loop logs frame gaps. Headless Chromium, Desktop Chrome viewport,
Apple Silicon Mac.

| CPU | frames | p50 gap | p95 gap | worst gap | gaps over 25 ms |
|---|---|---|---|---|---|
| 1× | 102 | 16.7 ms | 16.7 ms | 16.8 ms | 0 |
| 4× throttle | 107 | 16.7 ms | 16.8 ms | 33.4 ms | 2 |

Both runs hold 60fps at p95. At 4× two frames dropped. The spec checks that the `<g>`
transform changed, so the numbers come from a map that actually moved.

Limits: the dots are uniformly random, not the corpus's real clusters. Headless rAF is not a
phone GPU. The 4× throttle stands in for a mid-range phone. The live map was not
measured, because that needs a signed-in production session.

## Screenshots

| | desktop 1280 | mobile 375 |
|---|---|---|
| map, 805 dots, wardrobe ring | `map-desktop.jpg` | `map-mobile.jpg` |
| arrow-key focus on the wardrobe dot | `map-focused-desktop.jpg` | `map-focused-mobile.jpg` |
| `/compare` (fixture perfumes) | `compare-desktop.jpg` | `compare-mobile.jpg` |
