import type { SimilarApi } from '@/lib/api'
import type { CorpusPerfume } from './fixtures'

// The worst realistic catalogue: long and one-letter names, unbreakable brands, stacked
// diacritics, CJK, missing year/concentration/family, and a perfume with 30 notes.
// `fragrances.name` is `text` with no limit, so long names arrive from any import.
// Four starter slugs are reused so onboarding draws from this catalogue too.

let next = 0xc001

interface Shape {
  slug: string
  name: string
  brand: string
  family: string | null
  familyLabel?: string
  concentration?: string | null
  releaseYear?: number | null
  notes?: { top?: string[]; middle?: string[]; base?: string[]; unspecified?: string[] }
  accords?: string[]
}

function perfume(shape: Shape): CorpusPerfume {
  const { notes = {}, accords = [] } = shape
  return {
    id: `00000000-0000-4000-8000-00000000${(next++).toString(16)}`,
    familyLabel: shape.familyLabel ?? shape.family ?? '',
    api: {
      slug: shape.slug,
      name: shape.name,
      brand: shape.brand,
      concentration: shape.concentration === undefined ? 'edp' : shape.concentration,
      releaseYear: shape.releaseYear === undefined ? 2023 : shape.releaseYear,
      family: shape.family,
      notes: {
        top: notes.top ?? [],
        middle: notes.middle ?? [],
        base: notes.base ?? [],
        unspecified: notes.unspecified ?? [],
      },
      accords: accords.map((name, i) => ({ name, strength: Math.max(0.1, 0.95 - i * 0.08) })),
    },
  }
}

export const LONG = perfume({
  slug: 'santal-33-le-labo',
  name: "L'Eau d'Issey Pour Homme Wood & Wood Intense",
  brand: 'Issey Miyake',
  family: 'woods',
  familyLabel: 'Woods',
  notes: {
    top: ['Calabrian Bergamot', 'Pink Peppercorn', 'Cardamom'],
    middle: ['Madagascar Bourbon Vanilla Absolute', 'Iris Pallida', 'Violet Leaf'],
    base: ['Australian Sandalwood', 'Virginia Cedar', 'Ambroxan', 'Cashmeran'],
  },
  accords: ['woody', 'powdery', 'warm spicy', 'aromatic', 'fresh spicy', 'amber'],
})

export const ONE_LETTER = perfume({
  slug: 'sauvage-dior',
  name: 'Y',
  brand: 'Yves Saint Laurent',
  family: null,
  familyLabel: '',
  concentration: null,
  releaseYear: null,
})

export const DIACRITICS = perfume({
  slug: 'la-vie-est-belle-lancome',
  name: 'Hương Sen Đà Lạt — Nước Hoa Thủ Công',
  brand: 'Nước Hoa Sài Gòn',
  family: 'whiteflower',
  familyLabel: 'Floral',
  notes: { top: ['Lotus'], middle: ['Jasmine Sambac'], base: ['Agarwood'] },
  accords: ['floral', 'aquatic', 'woody'],
})

export const EXTRAIT = perfume({
  slug: 'aventus-creed',
  name: 'Baccarat Rouge 540 Extrait de Parfum',
  brand: 'Maison Francis Kurkdjian',
  family: 'amber',
  familyLabel: 'Amber',
  concentration: 'extrait',
  notes: {
    top: ['Saffron', 'Bitter Almond'],
    middle: ['Egyptian Jasmine'],
    base: ['Ambergris', 'Fir Resin', 'Cedar'],
  },
  accords: ['amber', 'woody', 'warm spicy', 'sweet'],
})

export const UNBREAKABLE_BRAND = perfume({
  slug: 'light-blue-eau-intense-pour-homme-dolce-gabbana',
  name: 'Light Blue Eau Intense Pour Homme',
  brand: 'Dolce&Gabbana',
  family: 'citrus',
  familyLabel: 'Citrus',
  notes: { top: ['Grapefruit', 'Mandarin Orange'], middle: ['Sea Water'], base: ['Musk'] },
  accords: ['citrus', 'aquatic', 'fresh', 'woody'],
})

export const CJK = perfume({
  slug: 'zen-shiseido',
  name: '禅 Zen',
  brand: '資生堂 Shiseido',
  family: 'spices',
  familyLabel: 'Spices',
  releaseYear: 1964,
  notes: { top: ['Ginger'], middle: ['Incense'], base: ['Sandalwood'] },
  accords: ['warm spicy', 'woody', 'amber'],
})

export const MANY_NOTES = perfume({
  slug: 'oud-for-greatness-initio',
  name: 'Oud for Greatness',
  brand: 'Initio Parfums Privés',
  family: 'leather',
  familyLabel: 'Leather',
  notes: {
    top: ['Saffron', 'Nutmeg', 'Lavender', 'Pink Pepper', 'Elemi', 'Davana'],
    middle: ['Agarwood (Oud)', 'Patchouli', 'Orris Root', 'Cypriol Oil', 'Birch Tar'],
    base: ['Musk', 'Ambergris', 'Labdanum', 'Benzoin', 'Tonka Bean', 'Castoreum'],
    unspecified: [
      'Leather',
      'Tobacco Leaf',
      'Guaiac Wood',
      'Styrax',
      'Opoponax',
      'Frankincense',
      'Myrrh',
      'Cinnamon Bark',
      'Clove Bud',
      'Cade Oil',
      'Vetiver Haiti',
      'Hay Absolute',
      'Immortelle',
    ],
  },
  accords: ['leather', 'oud', 'smoky', 'animalic', 'warm spicy', 'balsamic', 'woody', 'amber'],
})

export const SHORT = perfume({
  slug: 'tobacco-vanille-tom-ford',
  name: 'Eau Sauvage',
  brand: 'Dior',
  family: 'fresh',
  familyLabel: 'Fresh & Green',
  concentration: 'edt',
  releaseYear: 1966,
  notes: { top: ['Lemon'], middle: ['Hedione'], base: ['Vetiver'] },
  accords: ['citrus', 'aromatic', 'fresh'],
})

export const COMPOUND = perfume({
  slug: 'ganymede-marc-antoine-barrois',
  name: 'Ganymede',
  brand: 'Marc-Antoine Barrois',
  family: 'animalic',
  familyLabel: 'Skin & Musk',
  notes: { top: ['Mandarin Orange'], middle: ['Violet'], base: ['Akigalawood', 'Immortelle'] },
  accords: ['mineral', 'leather', 'woody', 'fruity'],
})

export const WORST_CASE: readonly CorpusPerfume[] = [
  LONG,
  ONE_LETTER,
  DIACRITICS,
  EXTRAIT,
  UNBREAKABLE_BRAND,
  CJK,
  MANY_NOTES,
  SHORT,
  COMPOUND,
]

/** Every other worst-case perfume as a neighbour, with long trait names in the explanation. */
export function worstSimilar(slug: string): SimilarApi {
  const base = WORST_CASE.find((p) => p.api.slug === slug)
  const rows = WORST_CASE.filter((p) => p.api.slug !== slug).map((p, i) => ({
    slug: p.api.slug,
    name: p.api.name,
    brand: p.api.brand,
    ...(p.api.concentration !== null && { concentration: p.api.concentration }),
    ...(p.api.releaseYear !== null && { releaseYear: p.api.releaseYear }),
    ...(p.api.family !== null && { family: p.api.family }),
    score: Math.max(0.05, 0.97 - i * 0.12),
    raw: Math.max(0.05, 0.97 - i * 0.12),
    penalty: 1,
    components: { accords: 0.8, notes: 0.5, family: 1, dims: 0.9 },
    explanation: {
      shares: {
        notes: [
          { name: 'madagascar bourbon vanilla absolute', share: 0.21 },
          { name: 'australian sandalwood', share: 0.12 },
          { name: 'calabrian bergamot', share: 0.08 },
        ],
        accords: ['woody', 'warm spicy', 'powdery', 'fresh spicy'],
        noteShare: 0.41,
        accordShare: 0.33,
      },
      differs: {
        dims: [
          { axis: 'freshWarm' as const, delta: 0.3, label: 'warmer' },
          { axis: 'cleanSensual' as const, delta: -0.25, label: 'cleaner' },
        ],
        adds: [
          { kind: 'accord' as const, name: 'balsamic' },
          { kind: 'note' as const, name: 'agarwood (oud)' },
        ],
        lacks: [{ kind: 'note' as const, name: 'virginia cedar' }],
      },
      dataNotes:
        i === 1 ? [{ side: 'candidate' as const, reason: 'few-notes' as const, noteCount: 0 }] : [],
    },
  }))
  return {
    base: slug,
    baseName: base?.api.name ?? slug,
    filter: {},
    candidates: rows.length,
    count: rows.length,
    rows,
  }
}
