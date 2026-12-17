import type { ParsedQuery } from '../src/query'
import type { Perfume } from '../src/types'

/**
 * Owner-reviewed eval set for the rule-based parser (M6 slice ③). It runs on SEED
 * plus EVAL_EXTRA, so concentrations use SEED's spelling ("Eau de Toilette").
 * A case is correct when anchor, more, less, season, time, filters and vibes all match;
 * `ignored` is reported, not graded.
 */
export interface EvalExpect {
  /** a SEED slug, or the raw text when the name is ambiguous or unknown */
  anchor?: string
  more?: string[]
  less?: string[]
  season?: 'spring' | 'summer' | 'autumn' | 'winter'
  time?: 'day' | 'night'
  filters?: { note?: string; concentration?: string; accord?: string; family?: string }
  /** mood words from VIBE_ACCORDS (M6 slice ④) */
  vibes?: string[]
}

export interface EvalCase {
  text: string
  expect: EvalExpect
  /** words the parser should report as not understood */
  ignored?: string[]
}

/** Two close names, so "like colonia" has no confident match and the user picks. */
export const EVAL_EXTRA: Perfume[] = [
  {
    id: 'colonia-essenza',
    brand: 'Acqua di Parma',
    name: 'Colonia Essenza',
    concentration: 'Eau de Cologne',
    notes: { top: ['Bergamot', 'Lemon'], middle: ['Lavender', 'Rose'], base: ['Vetiver'] },
    accords: ['citrus', 'aromatic'],
  },
  {
    id: 'colonia-intensa',
    brand: 'Acqua di Parma',
    name: 'Colonia Intensa',
    concentration: 'Eau de Cologne',
    notes: { top: ['Bergamot', 'Ginger'], middle: ['Cardamom'], base: ['Leather', 'Patchouli'] },
    accords: ['citrus', 'leather'],
  },
]

export const EVAL_CASES: EvalCase[] = [
  // anchor + one adjustment
  { text: 'like aventus but less fruity', expect: { anchor: 'aventus', less: ['fruity'] } },
  { text: 'like Terre d’Hermes, less citrus', expect: { anchor: 'terre', less: ['citrus'] } },
  { text: 'Sycomore less smoky', expect: { anchor: 'sycomore', less: ['smoky'] } },
  { text: 'aventus without the smoke', expect: { anchor: 'aventus', less: ['smoky'] } },
  { text: 'like Delina, fewer fruits', expect: { anchor: 'delina', less: ['fruity'] } },
  { text: 'something like angel but not so gourmand', expect: { anchor: 'angel', less: ['gourmand'] } },
  { text: 'tobacco vanille but not too sweet', expect: { anchor: 'tobacco-vanille', less: ['gourmand'] } },
  { text: 'black orchid without vanilla', expect: { anchor: 'black-orchid', less: ['vanilla'] } },
  { text: 'cool water but less aquatic', expect: { anchor: 'cool-water', less: ['aquatic'] } },

  // anchor + several adjustments
  {
    text: 'like santal 33 but less woody and more floral',
    expect: { anchor: 'santal33', less: ['woody'], more: ['floral'] },
  },
  {
    text: 'like encre noire but more green and less smoky',
    expect: { anchor: 'encre-noire', more: ['green'], less: ['smoky'] },
  },

  // anchor + context
  { text: 'similar to sauvage for summer', expect: { anchor: 'sauvage', season: 'summer' } },
  { text: 'like light blue for winter', expect: { anchor: 'light-blue', season: 'winter' } },
  {
    text: 'like grey vetiver for autumn mornings',
    expect: { anchor: 'grey-vetiver', season: 'autumn', time: 'day' },
  },
  { text: 'dupe of bleu de chanel for date night', expect: { anchor: 'bleu-de-chanel', time: 'night' } },

  // anchor with words the corpus cannot answer
  { text: 'like bleu de chanel but cheaper', expect: { anchor: 'bleu-de-chanel' }, ignored: ['cheaper'] },
  { text: 'tom ford oud wood but brighter', expect: { anchor: 'oud-wood' }, ignored: ['brighter'] },
  { text: 'similar to N°5 but warmer', expect: { anchor: 'no5' }, ignored: ['warmer'] },
  { text: 'like shalimar extrait', expect: { anchor: 'shalimar' }, ignored: ['extrait'] },

  // anchors the parser must not guess
  { text: 'like colonia', expect: { anchor: 'colonia' } },
  { text: 'like xqzvw', expect: { anchor: 'xqzvw' } },

  // no anchor: accords, context, filters
  { text: 'a woody scent for winter nights', expect: { more: ['woody'], season: 'winter', time: 'night' } },
  {
    text: 'fresh citrus edt for hot days',
    expect: {
      more: ['fresh', 'citrus'],
      season: 'summer',
      time: 'day',
      filters: { concentration: 'Eau de Toilette' },
    },
  },
  { text: 'summer evening, aquatic', expect: { more: ['aquatic'], season: 'summer', time: 'night' } },
  { text: 'eau de parfum with rose', expect: { filters: { concentration: 'Eau de Parfum', note: 'rose' } } },
  { text: 'powdery floral', expect: { more: ['powdery', 'floral'] } },
  { text: 'smoky woods', expect: { more: ['smoky', 'woody'] } },
  { text: 'chypre for spring', expect: { more: ['chypre'], season: 'spring' } },
  { text: 'night out, leather and tobacco', expect: { more: ['leather', 'tobacco'], time: 'night' } },
  {
    text: 'a gourmand perfume that isn’t too heavy',
    expect: { more: ['gourmand'] },
    ignored: ['heavy'],
  },

  // vibes (M6 slice ④)
  {
    text: 'something mysterious for winter nights',
    expect: { vibes: ['mysterious'], season: 'winter', time: 'night' },
  },
  { text: 'like aventus but more playful', expect: { anchor: 'aventus', vibes: ['playful'] } },
  { text: 'clean and fresh', expect: { vibes: ['clean'], more: ['fresh'] } },
  { text: 'a cozy gourmand', expect: { vibes: ['cozy'], more: ['gourmand'] } },
  { text: 'sexy evening scent', expect: { vibes: ['sexy'], time: 'night' } },
  {
    text: 'dreamy floral, not too sweet',
    expect: { vibes: ['dreamy'], more: ['floral'], less: ['gourmand'] },
  },
  { text: 'elegant, office-safe', expect: { vibes: ['elegant'] }, ignored: ['office', 'safe'] },
]

export interface EvalOutcome {
  text: string
  correct: boolean
  /** field: expected → got, for each field that differs */
  misses: string[]
  ignored: string[]
}

const sorted = (list: readonly string[] | undefined) => [...(list ?? [])].sort().join(',')

/** Compares one parse with its expected fields; adjust lists compare as sets. */
export function grade(text: string, expect: EvalExpect, query: ParsedQuery, ignored: string[]): EvalOutcome {
  const got = {
    anchor: query.anchor ?? '',
    more: sorted(query.adjust.filter((a) => a.dir === 'more').map((a) => a.accord)),
    less: sorted(query.adjust.filter((a) => a.dir === 'less').map((a) => a.accord)),
    season: query.context?.season ?? '',
    time: query.context?.time ?? '',
    filters: JSON.stringify(Object.entries(query.filters).sort()),
    vibes: sorted(query.vibes),
  }
  const want = {
    anchor: expect.anchor ?? '',
    more: sorted(expect.more),
    less: sorted(expect.less),
    season: expect.season ?? '',
    time: expect.time ?? '',
    filters: JSON.stringify(Object.entries(expect.filters ?? {}).sort()),
    vibes: sorted(expect.vibes),
  }
  const misses = (Object.keys(want) as (keyof typeof want)[])
    .filter((key) => want[key] !== got[key])
    .map((key) => `${key}: ${want[key] || '∅'} → ${got[key] || '∅'}`)
  return { text, correct: misses.length === 0, misses, ignored }
}
