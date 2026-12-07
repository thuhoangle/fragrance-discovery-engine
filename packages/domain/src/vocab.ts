/**
 * Controlled note-family vocabulary — the single source of truth for the
 * product's family taxonomy (M1).
 *
 * The taxonomy has TEN pigments (design approved 7 in M0; M1 adds fruity,
 * leather and amber after the Scento family mapping review). These ids are
 * stable across the domain package, the DB `families` reference table, and the
 * web pigment styles (`bg-pig-<id>` / `text-*` — the web token map must be
 * extended when a real pigment lands in the UI).
 *
 * Scento's own 14-family tree is mapped into this taxonomy in
 * `SCENTO_FAMILY_TO_PIGMENT` (curated + user-reviewed, used at ingestion).
 */

/** The ten product note families. */
export type PigmentFamily =
  | 'citrus'
  | 'fruity'
  | 'fresh'
  | 'whiteflower'
  | 'spices'
  | 'woods'
  | 'leather'
  | 'amber'
  | 'gourmand'
  | 'animalic'

export interface FamilyDef {
  id: PigmentFamily
  /** Short display label (matches the pigment name). */
  label: string
  /** Beginner-first plain-words description for the vocabulary UI. */
  description: string
}

export const FAMILIES: readonly FamilyDef[] = [
  { id: 'citrus', label: 'Citrus', description: 'Bright, sparkling citrus peel — bergamot, lemon, neroli. Clean and quick.' },
  { id: 'fruity', label: 'Fruity', description: 'Juicy fruit — berry, peach, tropical flesh. Sun-ripe and sweet-fresh.' },
  { id: 'fresh', label: 'Fresh & Green', description: 'Green, herb and sea air — cut grass, tea, leaves, ozone. Cool and crisp.' },
  { id: 'whiteflower', label: 'Floral', description: 'Open-air and creamy blooms — rose, jasmine, orange blossom; powdery soft.' },
  { id: 'spices', label: 'Spices', description: 'Warm, sharp spice — pepper, saffron, cardamom, cinnamon, clove.' },
  { id: 'woods', label: 'Woods', description: 'Dry, creamy or earthy wood and root — cedar, sandalwood, vetiver, oud.' },
  { id: 'leather', label: 'Leather', description: 'Dark, tanned and smoky — leather, suede, tobacco, birch tar.' },
  { id: 'amber', label: 'Amber', description: 'Warm, golden resin — amber, labdanum, benzoin, incense. Enveloping.' },
  { id: 'gourmand', label: 'Gourmand', description: 'Edible warmth — vanilla, tonka, caramel, praline, coffee, honey.' },
  { id: 'animalic', label: 'Skin & Musk', description: 'Soft musk that smells like clean warm skin or fresh laundry.' },
] as const

export const FAMILY_BY_ID: Readonly<Record<PigmentFamily, FamilyDef>> = Object.fromEntries(
  FAMILIES.map((f) => [f.id, f]),
) as Record<PigmentFamily, FamilyDef>

/**
 * Scento's 14 families → product pigment (user-reviewed, Dec 2026).
 * Keyed by Scento display name, which is what the API returns in each
 * perfume's `detail.family`. Add both `name` and `id` keys so a lookup is
 * robust whether the source gives the display name or the slug id.
 */
export const SCENTO_FAMILY_TO_PIGMENT: Readonly<Record<string, PigmentFamily>> = {
  // name                                       // id
  'Sunlit Citrus': 'citrus',                     'sunlit-citrus': 'citrus',
  'Orchard Fruit': 'fruity',                     'orchard-fruit': 'fruity',
  'Green Leaf': 'fresh',                         'green-leaf': 'fresh',
  'Petal Garden': 'whiteflower',                 'petal-garden': 'whiteflower',
  'White Bloom': 'whiteflower',                  'white-bloom': 'whiteflower',
  'Powder Veil': 'whiteflower',                  'powder-veil': 'whiteflower',
  'Spice Route': 'spices',                       'spice-route': 'spices',
  'Wood & Root': 'woods',                        'wood-root': 'woods',
  'Smoke & Leather': 'leather',                  'smoke-leather': 'leather',
  'Amber & Resin': 'amber',                      'amber-resin': 'amber',
  'Velvet Sweet': 'gourmand',                    'velvet-sweet': 'gourmand',
  'Skin Musk': 'animalic',                       'skin-musk': 'animalic',
  'Salt & Mineral': 'fresh',                     'salt-mineral': 'fresh',
  'Oud Court': 'woods',                          'oud-court': 'woods',
}

/** Map one Scento family (display name or slug id) to a product pigment. */
export function pigmentFor(family: string | null | undefined): PigmentFamily | undefined {
  if (!family) return undefined
  return SCENTO_FAMILY_TO_PIGMENT[family]
}

/** The 14 Scento family names (display) — a completeness reference. */
export const SCENTO_FAMILY_NAMES: readonly string[] = [
  'Sunlit Citrus', 'Orchard Fruit', 'Green Leaf', 'Petal Garden', 'White Bloom',
  'Powder Veil', 'Spice Route', 'Wood & Root', 'Smoke & Leather', 'Amber & Resin',
  'Velvet Sweet', 'Skin Musk', 'Salt & Mineral', 'Oud Court',
]
