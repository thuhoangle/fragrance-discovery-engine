# UI audit — five skill passes over `apps/web`

Order: break-ui → fix-layout-shift → mobile-native → animation review → emil-design-eng.
Each pass is one commit on `thuhoangle/ui-audit-pass`.

`before/` holds the master baseline, `after/` the branch result. Both come from
`e2e/perf/ui-audit.spec.ts`, which swaps the mock backend's catalogue for
`e2e/support/worst-case-fixtures.ts` (`test.use({ catalogue: { perfumes: WORST_CASE } })`):

```bash
AUDIT_STAGE=after PERF=1 pnpm exec playwright test --project=perf e2e/perf/ui-audit.spec.ts
```

The skill asks for an in-app "Demo / Worst case" toggle. The SPA has no mock layer of its
own (it always talks to Supabase and the API), so the toggle lives at the e2e data boundary
instead: the catalogue fixture option. It never ships.

## Showcase

`showcase/` holds one before/after image per visible change, built from the `before/` and
`after/` captures with the showcase skill (phone frame for 320px, browser frame for 1280px):

| Image | Change |
|---|---|
| `pyramid-compare.png` | note pyramid tiers wrap instead of pushing the page sideways |
| `search-compare.png` | `/search` byline drops under a long name on a phone |
| `wardrobe-compare.png` | wardrobe controls stack under the name on a phone |
| `discover-compare.png` | a filter set that matches nothing says so and points at the chips |
| `wearlog-compare.png` | a long wear log shows the last five and a "see all" link |
| `nonotes-compare.png` | a perfume with no notes says so instead of an empty pyramid |

## 1. break-ui

Worst-case catalogue: a 45-character name with `&` (`L'Eau d'Issey Pour Homme Wood & Wood
Intense`), a one-letter name with no year, concentration, family or notes (`Y`), stacked
Vietnamese diacritics, CJK (`禅 Zen`, `資生堂 Shiseido`), an unbreakable brand
(`Dolce&Gabbana`), a 30-note perfume, 12 wears on one perfume, and a filter set that matches
nothing. `fragrances.name` is `text` with no length limit, so nothing upstream caps these.

| # | Severity | Where | Worst case | What happened | Fix |
|---|---|---|---|---|---|
| 1 | Broken | note pyramid | `Madagascar Bourbon Vanilla Absolute` | `whitespace-nowrap` pushed the tier past the viewport; at 320px the page scrolled sideways (531px wide) | Tiers wrap, `min-h-14` + min widths (`note-pyramid.tsx`) |
| 2 | Ugly | `/search` rows | long name + long byline | name and byline squeezed into two narrow columns at 320px | Row wraps; byline drops under the name below `sm` (`search.tsx`) |
| 3 | Ugly | `/discover` results | filters that match nothing | `0 found` over an empty bordered list, no way forward | "nothing fits all of that." + "remove a chip above" (`discover.tsx`) |
| 4 | Fragile | wear log | 12 wears (unbounded) | every wear listed; a heavy user gets hundreds of rows | Recent 5, `see all N wears →`; the row being edited stays listed (`wear-log-panel.tsx`) |
| 5 | Ugly | detail, no notes | `Y` | empty pyramid area, "the smell changes as it wears" over nothing | "no notes listed for this one yet." / "listed without an order" (`detail.tsx`) |
| 6 | Ugly | wardrobe card | long names at 320px | status select column took half the card; names wrapped to 5 lines | Controls drop under the name below `sm` (`wardrobe.tsx`) |
| 7 | Ugly | similar panel header | `8 matches` at 320px | the count wrapped to two lines | count `shrink-0 whitespace-nowrap` (`similar-panel.tsx`) |
| 8 | Ugly | header mark | `Fragrance Discovery` at 320px | 0.32em tracking ran the label into the viewport edge | 0.24em below `sm` (`__root.tsx`) |
| 9 | Ugly | onboarding bloom | 5 of 5 rated | "three more and it's a flower." whatever the count | Copy counts down, then "it's a flower now." (`onboarding.tsx`) |
| 10 | Ugly | `/discover` pick list | long names | same two-column squeeze as #2 | Same wrap (`discover.tsx`) |

Left:
- Fragile: `fragrances.name` has no length limit in the schema. Not a UI fix; every surface now
  wraps instead of overflowing, which covers it.
- The footer's dev line ("tokens from docs/design-direction.md…") is placeholder copy from M0;
  out of scope for a UI-robustness pass.

Held up: profile pulls and wear patterns with long names (wrap cleanly); CJK and Vietnamese
diacritics (no clipping); null family (hollow dot); `1 perfume` / `1 match` plurals; similar
rows with long names; trait chips with long note names; the wardrobe `Y` card.

## 2. fix-layout-shift

`e2e/perf/layout-shift.spec.ts` loads each route signed in, with every data reply held
900 ms and the real Google fonts held 1.5 s, at 390px and 1440px, and records the Layout
Instability API's entries. Reports: `layout-shift/before.md`, `layout-shift/after.md`.

| # | Severity | Where | What moved | Cause | Fix |
|---|---|---|---|---|---|
| 1 | Mis-tap | every page, first load | the nav links, 57px down (mobile) or onto a new row (desktop) | `NameSearch` rendered nothing until the session restored, then the header grew | Draw the search box while the session restores; hide it only once signed out is known (`name-search.tsx`) |
| 2 | Jump | `/profile` | "your wears" appeared, then the profile pushed it off screen | the wear section rendered before the profile above it had a height | Place the wear section once the profile has loaded (`profile.tsx`) |
| 3 | Mis-tap | `/perfume/:slug` desktop | the "see all / show numbers / like this, but…" links, 152px down | the similar list was empty until data arrived | Four rows of the same box (hairline bar, no text) while loading (`similar-panel.tsx`) |
| 4 | Mis-tap | `/onboarding` mobile | "skip for now →" and the copy, 126px down | the loading state was one heading; the rating row and tracker came later | The loading state carries an invisible rating row and tracker of the same size (`onboarding.tsx`) |
| 5 | Jump | `/wardrobe` | each card grew 24px | the "worn 3× · last 1 Dec" line arrived with the wear counts | The line keeps its height while counts load (`wardrobe.tsx`) |
| 6 | Jump | `/map` | legend and caption, 39px down | the keyboard hint under the plot only rendered with data | `MapKeys` renders in the loading state too (`map-plot.tsx`, `map.tsx`) |
| 7 | Jitter | every page | italic lines 20–30px narrower, nav labels 1–6px, at font swap | `display=swap` over Times/Arial with different widths | Metric-matched `@font-face` fallbacks: Cormorant 94.4% of Times (86.2% italic), Inter 106.6% of Arial, ascent/descent from the loaded fonts (`index.css`) |

CLS, before → after (390px / 1440px):

| Route | 390px | 1440px |
|---|---|---|
| `/` | 0.059 → 0.001 | 0.148 → 0.000 |
| `/perfume/:slug` | 0.155 → 0.154 | 0.026 → 0.014 |
| `/discover` | 0.171 → 0.120 | 0.020 → 0.020 |
| `/wardrobe` | 0.061 → 0.061 | 0.001 → 0.000 |
| `/onboarding` | 0.025 → 0.001 | 0.003 → 0.000 |
| `/profile` | 0.287 → 0.118 | 0.054 → 0.007 |
| `/map` | 0.000 → 0.000 | 0.004 → 0.014* |
| `/compare` | 0.084 → 0.083 | 0.009 → 0.009 |

\* the 39px legend step is gone; what is left is the zoom control narrowing 4px when Inter
swaps in (a box over the plot, so its area counts) and a 27px step when "yours on the map"
arrives with the wardrobe, which only exists when there is something to list.

Left: what remains at 390px on `/perfume`, `/discover`, `/wardrobe`, `/profile` and
`/compare` is one source in every report: the footer, visible under a short "opening…"
state, leaving the viewport when the page's content arrives. Nothing the user reads or taps
moves. Removing it would mean a full-page skeleton per screen or pinning the footer below
the fold with `min-height`, which the skill counts as hiding the symptom. The footer is
still the M0 dev line, so it is better handled when it gets real content.

The skill's side-by-side videos are replaced by the before/after reports and the showcase
images at the end of this file; the shifts are listed with their elements and pixel moves.

## 3. mobile-native

| Symptom | Why | Change |
|---|---|---|
| Page zooms into the header search, the sign-in email, the wardrobe status select and (on iPad) the similar filters | iOS zooms into any field under 16px: they were 14px, 14px (`md:` only), 12px and 12px (`sm:` only) | 16px everywhere, the dense size only under a new `pointer-fine:` variant (`index.css`, `name-search.tsx`, `ui/input.tsx`, `wardrobe.tsx`, `similar-filters.tsx`) |
| Grey flash on every tap | the browser's tap highlight | `-webkit-tap-highlight-color: transparent` on `html`, with an ink-shift `:active` state for touch so there is still press feedback (`index.css`) |
| Tap feels late | double-tap-zoom wait | `touch-action: manipulation` on links, buttons, selects, radios, options |
| Long-press selects a button label | text selection on controls | `user-select: none` + no touch callout on buttons, radios, options; body text stays selectable |
| `remove`, `edit`, `see all →` hard to hit | 10px quiet links were 15px tall, under the design's 24px minimum | a pseudo-element takes every `QuietLink` to 27px without touching its neighbours (`quiet-link.tsx`) |
| Return key says "return" in search and sign-in | no `enterkeyhint` | `search` on the three search boxes; `send`, no autocapitalise/autocorrect on the email |

Checked and left alone:
- Hover: Tailwind v4's `hover:` already compiles to `@media (hover: hover)`, and there are no
  hand-written `:hover` rules.
- Height: the shell uses `min-h-dvh`; there is no `100vh`.
- `viewport-fit=cover`: nothing is fixed or edge to edge, so the default safe-area letterbox is
  right. Pull-to-refresh stays: this is a scrolling document, and no inner scroller chains.
- `theme-color`: the app has one light scheme and the tag matches the paper surface.

Decision for the owner — the scent map on a phone: d3-zoom takes one-finger drags on the
480px plot (it calls `preventDefault` on `touchmove`), so a swipe that starts on the map pans
it instead of scrolling the page. On a 390×844 screen there is 270–360px left to scroll from.
The native-feeling fix is cooperative gestures (one finger scrolls, two fingers pan and
zoom, as embedded Google Maps does). d3-zoom cannot do that through its `filter`: it starts
tracking from `changedTouches`, so the gesture needs its own touch handling. Left for a
separate change.

Needs a phone: input zoom, tap highlight, the tap delay and the long-press callout do not
reproduce in Playwright's iPhone emulation. The CSS is verified in the build output only.

## 4. Animation review (`improve-animations`, standing in for `review-animations`)

`review-animations` is not installed on this machine. `improve-animations` is the closest
skill: it audits motion and writes plans without editing code. The plans were small enough
to apply here, so this pass audits, then applies.

Recon: plain CSS and Tailwind v4 transitions, d3-transition for programmatic map zoom, one
keyframe (`bloom-breathe`). No motion library. The design doc fixes one easing ("wax",
`cubic-bezier(.22,1,.36,1)`), slow atmospheric motion and hover as ink-shift; those
decisions stand.

| # | Severity | Category | Location | Finding | Change |
|---|---|---|---|---|---|
| 1 | HIGH | Purpose, performance | `map-plot.tsx` `PointCard` | the point card eased `left/top/bottom` over 150ms on every arrow-key step and every pan frame: keyboard-driven motion, a layout-property animation, and a card that lagged behind its dot while panning | No transition: the card sits on its dot every frame (the `reduced` prop it needed is gone) |
| 2 | MEDIUM | Cohesion | `index.css` | the design's one easing was not a token; every Tailwind transition ran on Tailwind's default `cubic-bezier(.4,0,.2,1)` | `--ease-wax` token, and Tailwind's default transition curve set to it |
| 3 | MEDIUM | Cohesion | `use-map-zoom.ts` | programmatic zoom and pan used d3's default `easeCubic` (in-out), so the zoom buttons started slow | `easeWax`, a quintic ease-out close to the wax curve, on all three transitions |
| 4 | LOW | Performance | `ui/button.tsx` | `transition-all` | `transition-colors`, the only properties it changes |
| 5 | LOW | Missed | `similar-panel.tsx` | the list dimmed to 60% and back in one frame on every filter change | 300ms opacity crossfade (allowed under reduced motion) |
| 6 | LOW | Missed | `bloom.tsx` | onboarding's bloom swapped pigment instantly after each rating: the "drip" in the design brief | 1000ms background-color crossfade, `motion-safe:` only |

Cleared: `bloom-breathe` (opacity only, 7s, behind `prefers-reduced-motion`, as the design
asks); colour-only hover transitions on nav and links (150ms); d3 transitions already
interrupt on a new zoom or a drag, and drop to 0ms under reduced motion.

Not done: the design doc's ~12s wheel rotation and ~9s map-point float are not built. They
are new atmosphere, not corrections, so they are outside an audit pass.

## 5. emil-design-eng

Reviewed against the skill's checklist and the design direction's own rules (radius ≤ 4px,
no shadows, no gradients except the silver line, hover as ink-shift, motion as atmosphere).

| Before | After | Why |
| --- | --- | --- |
| `rounded-full` wear-log chips and member badge (`wear-log-form.tsx`, `sign-in-card.tsx`) | `rounded-md` (2px) | pill corners are on the design's don't list |
| `shadow-sm` on the header search suggestions; `shadow-xs` on every `Button` variant | hairline border only | "hairlines over shadows" |
| Onboarding tracker squares in a grey `bg-gradient-to-br` | each square in its perfume's flat family pigment, paper-2 when unknown | no gradients; colour comes from the data |
| `hover:text-stone` on wardrobe, similar and admin perfume links | `hover:decoration-ink` on the underline | hover is an ink-shift (the hairline darkens); fading to stone read as disabled |
| Discover's `search` button became `reading…` and changed width mid-click | both labels share one grid cell; the inactive one is `invisible` | the button keeps its size, and the accessible name still flips |

Considered and left, because the design direction settles them:
- No `scale(0.97)` press on buttons: the doc keeps motion as atmosphere and makes press and
  hover an ink-shift (pass 3 added that for touch).
- No stagger on result lists: they re-render on every chip toggle, tens of times a session.
- The header suggestions open without animation: typed into constantly, so instant is right.
