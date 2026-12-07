# Fragrance Discovery Engine — Design Direction v0.1

**Concept:** *Niche & quiet.* The app's own slogan — "your fragrance taste, made visible" — is the design brief. The interface is monochrome matter (ink on warm bone); all chromatic life comes from the data: seven note-family pigments, one per family, used everywhere the family appears. The voice is Co-Star: copy-first screens, notes as lexicon entries, deadpan second-person copy.

**Three houses as the mix:**
| House | Role | Translates to |
|---|---|---|
| Diptyque | The soul — warmth & matter | Cream/bone surfaces, botanical still-life energy, generous whitespace, high-contrast serif. |
| YSL × The Row | The bones — restraint & edge | Editorial grids, oversized type, hairline rules, wide-tracked uppercase micro-labels, one deep-black "night" section for contrast. |
| Chrome Hearts (a little) | The jewelry — a gothic whisper | Blackletter monogram, 1px metallic silver line, gunmetal micro-details. Single doses only: the mark, the wheel hub, a divider. |
| Co-Star | The voice — deadpan editorial | Notes defined like dictionary entries, underlined links, grayscale-eerie imagery, copy-first screens. We keep the bone default — Co-Star's full-black energy goes into the night section only. |

Interactive companions: `docs/ui-moodboard.html` (style tile) and `docs/ui-screens.html` (screen deck v0.2 — onboarding bloom, explore wheel, perfume detail, night scent map).

---

## Palette

| Token | Hex | Use |
|---|---|---|
| Paper | `#F3EFE7` | Default surface — warm cream, never pure white |
| Paper 2 | `#EBE5D9` | Panels, pressed surfaces |
| Ink | `#1C1813` | Text, primary actions — warm near-black |
| Stone | `#6B6353` | Secondary text, metadata — on light surfaces (5.2:1 on paper, 4.7:1 on paper-2) |
| Stone·night | `#867E72` | Secondary text inside night sections (4.7:1 on night) |
| Night | `#151210` | The sillage section — scent map & hero (bone text on ink) |
| Silver | `#B9B8B5` | The whisper — monogram frame, state hairlines, wheel hub. **Never gold.** |

**Note-family pigments** (one muted hue per family; selected states deepen the hue, never swap it):
`Spices #766A70 · Gourmand #D5BFA8 · White Flowers #E9D9CD · Animalic #C0B6A4 · Woods #7D6A56 · Fresh #6C6E5D · Citrus #C9BD8F`, plus the three M1 families `Fruity #CC9FA6 · Leather #684E48 · Amber #C49A5E` — the four dark hues (spices, woods, fresh, leather) are deepened to WCAG AA (≥4.5:1) so they can host paper text on wheel wedges; the light six host ink text. As graphics on bone, pigment fills are 1.2–1.8:1 alone — every dot and stateable graphic pairs the fill with a 1px ink ring.

Chalky by design: values sit comfortably on bone and on night alike. Full saturation is banned — niche is dusty.

## Typography

| Role | Face | Notes |
|---|---|---|
| Display | Cormorant Garamond (500/600, + italic) | Headlines, numbers, quotes — the "felt" voice |
| UI | Inter (400/500) | Labels, data, controls — the "read" voice |
| Mark | UnifrakturMaguntia | Blackletter monogram only; one use per screen; never body copy |

Rules: uppercase labels always wide-tracked (~0.22–0.32em) and small (9–12px). Hairline dividers between all sections. No pure-black text anywhere — ink is warm.

## The voice (Co-Star)

The user's favorite reference is Co-Star; its aesthetic becomes the app's *voice* layer, layered on top of the three houses.

- **Notes are lexicon entries.** A note is a term, a role mark (`n. · base`), and one deadpan definition — *"cedar — a dry, woody quiet; pencil shavings and still air."* Data as dictionary, never bland cards.
- **Links are underlines, not buttons.** A quiet `see 6 similar in woods →` in tracked caps does what a filled CTA does without raising its voice.
- **Copy is deadpan, second person, fatalistic-warm:** "you don't choose a scent. it chooses you." Short sentences; periods over exclamation marks.
- **Imagery is grayscale matter, slightly eerie** — botanical still-life bordering on the unrecognizable (Co-Star's "human yet synthetic" flyer aesthetic) — kept monochrome so the seven pigments stay the only color in the UI.
- **Copy-first screens:** a screen may be mostly type with one data moment; layout stays on a strict editorial grid, nothing centered.

## Layout system

- **Editorial grid:** numbered objects (01 02 03, as in the BYREDO reference), asymmetric gutters, generous whitespace as a first-class element.
- **Surfaces:** flat; borders are 1px hairlines (`rgba(ink,.16)`). Radius ≤ 4px. No shadows, no gradients (silver line excepted).
- **Structure:** bone-light default; exactly one night section per screen family (scent map, hero). Micro-labels track wide; big type breathes.

## Motion

- One easing everywhere: `cubic-bezier(.22,1,.36,1)` ("wax"), durations 600–1200ms.
- Slow drift: wheel ~12s loop, blooms breathe ~7s, map points float ~9s. Motion is atmosphere, not feedback.
- Hover = ink-shift: a hairline darkens, a label gains weight. Never fills, never shadows, never scale beyond 1.02.

## Accessibility (WCAG 2.2 AA)

Every token is measured with WCAG relative luminance, not guessed. Audit of the final palette:

| Pair | Ratio | Verdict |
|---|---|---|
| ink / paper | 15.4:1 | AA text ✓ |
| stone `#6B6353` / paper (and paper-2) | 5.2:1 (4.7:1) | AA text ✓ |
| stone-night `#867E72` / night | 4.7:1 | AA text ✓ |
| paper / night | 16.3:1 | AA text ✓ |
| paper / spices `#766A70` · woods `#7D6A56` · fresh `#6C6E5D` | ≥ 4.5:1 | AA text on wheel wedges ✓ |
| ink / gourmand · white-flower · animalic | 8.8–12.8:1 | AA text ✓ |
| light pigment fills on bone (citrus 1.6:1, white-flower 1.2:1) | < 3:1 | graphics ✗ → **1px ink ring** (15.4:1) carries the signal; the fill is decorative |

Rules that make it hold:

- **Focus:** `:focus-visible` only, 2px ink ring with 3px offset (paper ring inside night sections). Verify the ring against every adjacent color; preserve system colors in forced-colors mode.
- **Keyboard:** the family wheel is a `radiogroup` with roving tabindex — ←/→ moves selection, Home/End jump to the ends, the label announces "Woods, selected". The note list is a polite `aria-live` region. All controls are native elements; no `div onClick`.
- **Color never alone:** wheel selection = rim tick + the slice slid out of the disc + label weight + caption text; map dots = ink ring + label on hover/focus; explanation bars = width + percentage text; silver state lines always paired with an ink change.
- **Motion:** everything sits inside `@media (prefers-reduced-motion: no-preference)` — under reduced motion, opacity crossfades only, the wheel loop and bloom drift are disabled, no autoplay.
- **Size & zoom:** 24×24px minimum targets (44 on touch), extended with pseudo-elements that never overlap; fluid `clamp()` type; reflows at 320px without horizontal scroll; 200% zoom loses no content.
- **Names & structure:** one `<h1>`; skip-link as the first focusable element; decorative botanical imagery `alt=""`; icon buttons labeled by action ("Search", not "magnifying glass"); inputs bound to real `<label>`s (a placeholder is never a label).

## UX principles (beginner-first)

The target user likes perfume; they are not a perfumer. Every screen must work for someone who has never read a note pyramid — the engine stays deep, the surface stays plain.

- **Plain words are the default.** No control copy uses perfumery jargon. When jargon is unavoidable it carries a plain gloss right beside it: "Eau de Parfum (lasts longer)", "base note (lingers longest)".
- **Definitions are comparisons.** The lexicon stays — but definitions use everyday pictures: "cedar — like a pencil sharpener", "vetiver — like wet earth after rain". No dictionary codes in the reading path; position is shown by the pyramid's time tiers.
- **Time, not structure, explains the pyramid.** Tiers read "first 15 min / a few hours / until it fades", never "top / heart / base". The structure stays available but is never required.
- **Words before numbers.** Similarity shows "very close / close / related" plus a bar; raw scores and percentages hide behind `show numbers →`. The same rule applies to weights and axes.
- **Axes in human terms.** The scent map reads "bright ↔ warm" and "soapy ↔ skin-like", not "fresh↔warm × clean↔sensual". Each dot is one of your perfumes.
- **Teach in place.** A glossary link sits beside the first unfamiliar word on a screen and opens a plain-words definition — never a wiki paragraph, never a new page.
- **Progressive disclosure.** The beginner default is calm and wordless; the engine (numbers, positions, weights) is one honest link away. Advanced never blocks simple — no screen requires a concept to be understood before it can be used.
- **Escape hatches, not traps.** "Not yet" on any unknown scent, "skip for now" on onboarding, an action at the end of every explore state ("see perfumes in woods →"), and no dead-end lists ("see all 6 →"). A beginner can always move forward without knowing anything.
- **Never imply more than you show.** The pyramid displays three notes and says "+9 more" — every simplified view admits that it is simplified. Full data is one link away.

## Signature moments (mapped to the product plan)

1. **Onboarding → taste bloom** (journey 1): rating each starter perfume drips its pigment into a shared bloom; the first "taste map" is a flower your ratings painted.
2. **The family wheel** (journey 4): semicircular wheel of the seven pigments, slow rotation, turn → the note list fills. The Diptyque Scent Lab generative idea, made calm. Selection is never color alone: a rim tick on the selected slice, the slice slid out of the disc, label weight and caption text — keyboard-operable as a radiogroup.
3. **The bloom** (Diptyque ref): top/heart/base blend as three nesting pigment circles — the "made visible" payoff.
4. **Scent map** (journey 4): night section; wardrobe as floating points on fresh↔warm / clean↔sensual axes; hover a point for its pigments. The Saltcraft "one immersive world" distilled to a single screen. Every dot wears a 1px ink ring (pigment fills are 1.2–1.8:1 on bone alone); identity comes from ring + label.
5. **Similar panel** (journey 3): explanations as structured bars/chips (shares 62% iris · differs warmer +0.3), never prose — per the plan's deterministic-explanation rule. Note pages render as lexicon entries (term, role, deadpan definition) — the Co-Star voice on top of the deterministic data.
6. **Compare view:** split bone/night panels (the YSL duality) — one scent light, one dark.

## Reference ledger

| Ref | Take |
|---|---|
| Diptyque Scent Lab (ArtCenter) | Note → color → generative graphic. The core mechanic, not a flourish. |
| Le Sel d'Issey Saltcraft | One immersive world, restrained — grain texture + the night scent map. |
| "UX/UI aligned with PR" (Medium) | The interface IS the brand narrative: no banners, no hero CTAs, the scent never sells itself. |
| BYREDO e-comm redesign (Behance) | Editorial numbered grid, monochrome chrome + full-color photography, huge type on white. |
| Trémoille landing (Behance) | Minimalism + expressive type on black — the sillage section mood. |

## Do / Don't

- **Do:** bone default + one night section · pigments carry all color · hairlines over shadows · structured explanations · notes as lexicon entries · one blackletter + one silver line per screen · slow warm motion · **plain words for beginners, numbers behind links** · AA token contrast, color never the only signal.
- **Don't:** full-black defaults · saturated gradients/glows · gold (silver is the whisper) · card shadows, pop/bounce, hover fills · LLM prose for explanations · pill corners (>4px radius) · button-y controls where an underline link will do · color-only states or motion without a reduced-motion guard.

## shadcn/Tailwind token mapping (for implementation)

```
--background: 42 33% 93%      /* #F3EFE7 */
--foreground: 27 15% 9%       /* #1C1813 */
--card: 42 33% 93%            /* paper */
--primary: 27 15% 9%          /* ink */
--secondary: 40 22% 88%       /* paper-2 */
--muted: 40 18% 90%
--muted-foreground: 33 9% 37% /* stone #6B6353 (light); night sections swap to 33 8% 48% (#867E72) */
--accent: 40 22% 86%
--border: 32 18% 78%          /* hairline */
--input: 32 18% 78%
--ring: 27 15% 9%
--radius: 0.25rem
--font-sans: Inter
--font-display: "Cormorant Garamond"
/* night sections: swap background/foreground locally */
```

Pigments become a Tailwind palette (`pig-woods`, `pig-spices`, …) used by chips, map dots, wheels, and blooms — single source, consistent everywhere. Three are AA-darkened (`pig-spices #766A70`, `pig-woods #7D6A56`, `pig-fresh #6C6E5D`); every pigment graphic pairs the fill with a 1px ink ring.