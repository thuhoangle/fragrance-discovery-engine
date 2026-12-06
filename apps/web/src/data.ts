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

export interface StarterPerfume {
  id: string
  name: string
  brand: string
  concentration: string
  year: number
  family: FamilyId
}

export const STARTER: StarterPerfume[] = [
  { id: 'santal33', name: 'Santal 33', brand: 'Le Labo', concentration: 'Eau de Parfum', year: 2011, family: 'woods' },
  { id: 'sauvage', name: 'Sauvage', brand: 'Dior', concentration: 'Eau de Toilette', year: 2015, family: 'fresh' },
  { id: 'sycomore', name: 'Sycomore', brand: 'Chanel', concentration: 'Eau de Parfum', year: 2008, family: 'woods' },
  { id: 'lavie', name: 'La Vie est Belle', brand: 'Lancôme', concentration: 'Eau de Parfum', year: 2012, family: 'gourmand' },
  { id: 'no5', name: 'N°5', brand: 'Chanel', concentration: 'Eau de Parfum', year: 1986, family: 'whiteflower' },
  { id: 'aventus', name: 'Aventus', brand: 'Creed', concentration: 'Eau de Parfum', year: 2010, family: 'fresh' },
  { id: 'shalimar', name: 'Shalimar', brand: 'Guerlain', concentration: 'Eau de Toilette', year: 1925, family: 'animalic' },
  { id: 'terre', name: "Terre d'Hermès", brand: 'Hermès', concentration: 'Eau de Toilette', year: 2006, family: 'citrus' },
]

export interface MapDot {
  name: string
  family: FamilyId
  x: number
  y: number
}

export const MAP_DOTS: MapDot[] = [
  { name: 'Santal 33', family: 'woods', x: 62, y: 30 },
  { name: 'Encre Noire', family: 'woods', x: 74, y: 22 },
  { name: 'La Vie est Belle', family: 'gourmand', x: 24, y: 60 },
  { name: 'Sauvage', family: 'fresh', x: 34, y: 72 },
  { name: 'N°5', family: 'whiteflower', x: 44, y: 52 },
  { name: 'Shalimar', family: 'animalic', x: 18, y: 34 },
  { name: "Terre d'Hermès", family: 'citrus', x: 55, y: 66 },
  { name: 'Aventus', family: 'fresh', x: 68, y: 48 },
  { name: 'Sycomore', family: 'woods', x: 63, y: 16 },
  { name: 'Flowerbomb', family: 'gourmand', x: 30, y: 44 },
]

export interface PyramidTier {
  pos: string
  name: string
  tone: 1 | 2 | 3
}

export interface SimilarRow {
  name: string
  brand: string
  closeness: string
  score: number
  family: FamilyId
}

export const SYCOMORE = {
  name: 'Sycomore',
  brand: 'Chanel',
  year: 2008,
  concentration: 'Eau de Parfum',
  tiers: [
    { pos: 'first 15 min', name: 'Juniper', tone: 1 },
    { pos: 'a few hours', name: 'Cypress', tone: 2 },
    { pos: 'until it fades', name: 'Vetiver', tone: 3 },
  ] as PyramidTier[],
  moreNotes: [
    'Sandalwood',
    'Tobacco',
    'Aldehydes',
    'Citrus peel',
    'Moss',
    'Incense',
    'Orris',
    'Cedar',
    'Amber',
  ],
  similar: [
    { name: 'Encre Noire', brand: 'Lalique', closeness: 'very close', score: 71, family: 'woods' },
    { name: 'Vétiver Extraordinaire', brand: 'Frédéric Malle', closeness: 'close', score: 66, family: 'woods' },
    { name: "Terre d'Hermès", brand: 'Hermès', closeness: 'related', score: 58, family: 'citrus' },
    { name: 'Grey Vetiver', brand: 'Tom Ford', closeness: 'related', score: 55, family: 'fresh' },
    { name: 'Santal 33', brand: 'Le Labo', closeness: 'related', score: 49, family: 'woods' },
    { name: 'Original Vetiver', brand: 'Creed', closeness: 'related', score: 46, family: 'fresh' },
  ] as SimilarRow[],
  why: ['both smoky', 'both woody', 'vetiver in both'],
}
