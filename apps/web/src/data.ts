import type { MatchExplanation, PigmentFamily } from '@fde/domain'

export type FamilyId =
  | 'spices'
  | 'gourmand'
  | 'whiteflower'
  | 'animalic'
  | 'woods'
  | 'fresh'
  | 'citrus'

export interface Note {
  name: string
  role: string
  def: string
}

export interface Family {
  id: FamilyId
  name: string
  labelInk: 'paper' | 'ink'
  notes: Note[]
}

export const FAMILY_HEX: Record<FamilyId, string> = {
  spices: '#766A70',
  gourmand: '#D5BFA8',
  whiteflower: '#E9D9CD',
  animalic: '#C0B6A4',
  woods: '#7D6A56',
  fresh: '#6C6E5D',
  citrus: '#C9BD8F',
}

export const FAMILIES: Family[] = [
  {
    id: 'spices',
    name: 'Spices',
    labelInk: 'paper',
    notes: [
      { name: 'Cardamom', role: 'top', def: 'like chai, black tea' },
      { name: 'Pepper', role: 'heart', def: 'like a sneeze, nicely' },
      { name: 'Tonka bean', role: 'base', def: 'like vanilla and almond' },
    ],
  },
  {
    id: 'gourmand',
    name: 'Gourmand',
    labelInk: 'ink',
    notes: [
      { name: 'Vanilla', role: 'base', def: 'like a bakery, warm' },
      { name: 'Praline', role: 'heart', def: 'like burnt sugar' },
      { name: 'Tonka', role: 'base', def: 'like almond and sweet' },
    ],
  },
  {
    id: 'whiteflower',
    name: 'White Flowers',
    labelInk: 'ink',
    notes: [
      { name: 'Jasmine', role: 'heart', def: 'like a summer night' },
      { name: 'Tuberose', role: 'heart', def: 'like white flowers, louder' },
      { name: 'Orange blossom', role: 'heart', def: 'like orange peel and soap' },
    ],
  },
  {
    id: 'animalic',
    name: 'Animalic',
    labelInk: 'ink',
    notes: [
      { name: 'Musk', role: 'base', def: 'like clean skin' },
      { name: 'Leather', role: 'base', def: 'like a new jacket' },
      { name: 'Civet', role: 'base', def: 'like an old fur coat' },
    ],
  },
  {
    id: 'woods',
    name: 'Woods',
    labelInk: 'paper',
    notes: [
      { name: 'Cedar', role: 'base', def: 'like a pencil sharpener' },
      { name: 'Vetiver', role: 'base', def: 'like wet earth after rain' },
      { name: 'Oud', role: 'base', def: 'like old wood and smoke' },
    ],
  },
  {
    id: 'fresh',
    name: 'Fresh',
    labelInk: 'paper',
    notes: [
      { name: 'Bergamot', role: 'top', def: 'like earl grey' },
      { name: 'Sea salt', role: 'top', def: 'like the beach' },
      { name: 'Mint', role: 'top', def: 'like toothpaste, good' },
    ],
  },
  {
    id: 'citrus',
    name: 'Citrus',
    labelInk: 'ink',
    notes: [
      { name: 'Lemon', role: 'top', def: 'like lemonade' },
      { name: 'Grapefruit', role: 'top', def: 'like a sour candy' },
      { name: 'Orange', role: 'top', def: 'like orange juice' },
    ],
  },
]

export interface PyramidTier {
  pos: string
  name: string
  tone: 1 | 2 | 3
}

export interface SimilarRow {
  slug: string
  name: string
  brand: string
  closeness: string
  score: number
  family: PigmentFamily | null
  explanation: MatchExplanation
}
