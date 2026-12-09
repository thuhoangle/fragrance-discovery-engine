import type { CorpusPerfume } from './fixtures'

let next = 0xb001

const FAMILY_BY_LABEL: Record<string, string> = {
  Woods: 'woods',
  Citrus: 'citrus',
  Gourmand: 'gourmand',
}

function perfume(
  slug: string,
  name: string,
  brand: string,
  familyLabel: string,
  accords: string[],
  notes: { top: string[]; middle: string[]; base: string[] },
): CorpusPerfume {
  const family = FAMILY_BY_LABEL[familyLabel] ?? null
  return {
    id: `00000000-0000-4000-8000-00000000${(next++).toString(16)}`,
    familyLabel,
    api: {
      slug,
      name,
      brand,
      concentration: 'edp',
      releaseYear: 2010,
      family,
      notes: { ...notes, unspecified: [] },
      accords: accords.map((a, i) => ({ name: a, strength: 0.9 - i * 0.2 })),
    },
  }
}

/** Five woody, three citrus, three gourmand: enough to cross the 8-rating line and move it. */
export const WOODY = [
  perfume('santal-33-le-labo', 'Santal 33', 'Le Labo', 'Woods', ['woody', 'smoky'], {
    top: ['Cardamom'],
    middle: ['Violet'],
    base: ['Sandalwood', 'Cedar'],
  }),
  perfume('oud-wood-tom-ford', 'Oud Wood', 'Tom Ford', 'Woods', ['woody', 'oriental'], {
    top: ['Rosewood'],
    middle: ['Oud'],
    base: ['Vetiver', 'Tonka Bean'],
  }),
  perfume('tam-dao-diptyque', 'Tam Dao', 'Diptyque', 'Woods', ['woody', 'creamy'], {
    top: ['Rosewood'],
    middle: ['Cypress'],
    base: ['Sandalwood', 'Musk'],
  }),
  perfume('encre-noire-lalique', 'Encre Noire', 'Lalique', 'Woods', ['woody', 'green'], {
    top: ['Cypress'],
    middle: ['Vetiver'],
    base: ['Musk', 'Cashmeran'],
  }),
  perfume('terre-d-hermes-hermes', "Terre d'Hermès", 'Hermès', 'Woods', ['woody', 'smoky'], {
    top: ['Orange'],
    middle: ['Pepper'],
    base: ['Vetiver', 'Cedar'],
  }),
]

export const CITRUS = [
  perfume('colonia-acqua-di-parma', 'Colonia', 'Acqua di Parma', 'Citrus', ['citrus', 'fresh'], {
    top: ['Lemon', 'Bergamot'],
    middle: ['Lavender'],
    base: ['Vetiver'],
  }),
  perfume(
    'neroli-portofino-tom-ford',
    'Neroli Portofino',
    'Tom Ford',
    'Citrus',
    ['citrus', 'aquatic'],
    {
      top: ['Bergamot', 'Mandarin'],
      middle: ['Neroli'],
      base: ['Amber'],
    },
  ),
  perfume(
    'eau-d-orange-verte-hermes',
    "Eau d'Orange Verte",
    'Hermès',
    'Citrus',
    ['citrus', 'green'],
    {
      top: ['Orange', 'Lemon'],
      middle: ['Mint'],
      base: ['Oakmoss'],
    },
  ),
]

export const GOURMAND = [
  perfume('angel-mugler', 'Angel', 'Mugler', 'Gourmand', ['gourmand', 'sweet'], {
    top: ['Bergamot'],
    middle: ['Honey'],
    base: ['Vanilla', 'Patchouli'],
  }),
  perfume(
    'black-opium-ysl',
    'Black Opium',
    'Yves Saint Laurent',
    'Gourmand',
    ['gourmand', 'sweet'],
    {
      top: ['Pear'],
      middle: ['Coffee'],
      base: ['Vanilla', 'Cedar'],
    },
  ),
  perfume(
    'la-vie-est-belle-lancome',
    'La Vie Est Belle',
    'Lancôme',
    'Gourmand',
    ['sweet', 'fruity'],
    {
      top: ['Blackcurrant'],
      middle: ['Iris'],
      base: ['Praline', 'Vanilla'],
    },
  ),
]

export const PROFILE_PERFUMES: readonly CorpusPerfume[] = [...WOODY, ...CITRUS, ...GOURMAND]
