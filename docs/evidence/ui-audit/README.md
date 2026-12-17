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
