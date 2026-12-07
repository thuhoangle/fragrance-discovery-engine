import { normalizeNote } from './normalize'

/**
 * Note → accord derivation (M1-e). Scento (and most perfumery datasheets) give
 * notes but NOT accords; the similarity engine's accords component (weight 0.4)
 * plus the dims component (0.15) therefore collapse to neutral 0.5 on Scento
 * data. This module closes that gap with a curated note→accord map, so a
 * perfume's accords can be derived from its notes (plan § ERD: `NOTE_ACCORD_MAP`
 * with weights, e.g. vanilla → sweet 0.9, → gourmand 0.7).
 *
 * Keys are CANONICAL note keys (the output of `normalizeNote` — lowercase,
 * root-matched: 'rose', 'tonka bean', 'pink pepper'). Weights follow the plan's
 * [0,1] style (1.0 = the note IS that accord). `accordsForNotes` returns
 * DISTINCT accord names (presence — the engine's features layer scores accords
 * at 1.0), so the map is forward-compatible if the engine ever consumes
 * strengths.
 *
 * Conservative by design: only well-established materiago matches. If a note is
 * absent here it simply contributes no accords (presence missed, not guessed).
 */

export interface NoteAccord {
  accord: string
  weight: number
}

/** Canonical note key -> accords with weights (curated; v1 draft, reviewable). */
export const NOTE_ACCORD_MAP: Readonly<Record<string, readonly NoteAccord[]>> = {
  // ---- citrus ----
  bergamot: [{ accord: 'citrus', weight: 0.9 }, { accord: 'fresh', weight: 0.3 }],
  lemon: [{ accord: 'citrus', weight: 0.9 }, { accord: 'fresh', weight: 0.4 }],
  mandarin: [{ accord: 'citrus', weight: 0.9 }, { accord: 'sweet', weight: 0.3 }],
  orange: [{ accord: 'citrus', weight: 0.9 }, { accord: 'sweet', weight: 0.4 }],
  grapefruit: [{ accord: 'citrus', weight: 0.9 }, { accord: 'fresh', weight: 0.4 }],
  'bitter orange': [{ accord: 'citrus', weight: 0.8 }],
  petitgrain: [{ accord: 'citrus', weight: 0.7 }, { accord: 'green', weight: 0.4 }],
  verbena: [{ accord: 'citrus', weight: 0.5 }, { accord: 'fresh', weight: 0.5 }],
  elemi: [{ accord: 'resinous', weight: 0.6 }, { accord: 'citrus', weight: 0.3 }],
  // ---- fruity ----
  apple: [{ accord: 'fruity', weight: 0.9 }, { accord: 'fresh', weight: 0.3 }],
  pineapple: [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }],
  blackcurrant: [{ accord: 'fruity', weight: 0.8 }, { accord: 'green', weight: 0.3 }],
  raspberry: [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }],
  peach: [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }, { accord: 'creamy', weight: 0.3 }],
  cherry: [{ accord: 'fruity', weight: 0.7 }, { accord: 'sweet', weight: 0.6 }],
  plum: [{ accord: 'fruity', weight: 0.7 }, { accord: 'sweet', weight: 0.5 }],
  pear: [{ accord: 'fruity', weight: 0.8 }, { accord: 'fresh', weight: 0.4 }],
  lychee: [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.4 }, { accord: 'floral', weight: 0.2 }],
  mango: [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }],
  'passion fruit': [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }],
  naseberry: [{ accord: 'fruity', weight: 0.6 }, { accord: 'sweet', weight: 0.5 }],
  'mediterranean fruit': [{ accord: 'fruity', weight: 0.8 }, { accord: 'sweet', weight: 0.3 }],
  fruit: [{ accord: 'fruity', weight: 0.8 }],
  rhubarb: [{ accord: 'fruity', weight: 0.6 }, { accord: 'green', weight: 0.4 }],
  dates: [{ accord: 'fruity', weight: 0.6 }, { accord: 'sweet', weight: 0.6 }, { accord: 'gourmand', weight: 0.4 }],
  'griotte syrup': [{ accord: 'fruity', weight: 0.5 }, { accord: 'sweet', weight: 0.7 }, { accord: 'gourmand', weight: 0.5 }],
  osmanthus: [{ accord: 'floral', weight: 0.7 }, { accord: 'fruity', weight: 0.5 }],
  buchu: [{ accord: 'green', weight: 0.6 }, { accord: 'fruity', weight: 0.4 }],
  // ---- fresh / green / aquatic ----
  tea: [{ accord: 'fresh', weight: 0.7 }, { accord: 'green', weight: 0.5 }],
  'green leaves': [{ accord: 'green', weight: 0.9 }, { accord: 'fresh', weight: 0.6 }],
  mint: [{ accord: 'fresh', weight: 0.8 }, { accord: 'green', weight: 0.6 }],
  sage: [{ accord: 'fresh', weight: 0.6 }, { accord: 'green', weight: 0.5 }],
  rosemary: [{ accord: 'green', weight: 0.7 }, { accord: 'fresh', weight: 0.5 }],
  thyme: [{ accord: 'green', weight: 0.6 }, { accord: 'fresh', weight: 0.4 }],
  galbanum: [{ accord: 'green', weight: 0.8 }, { accord: 'resinous', weight: 0.3 }],
  'violet leaf': [{ accord: 'green', weight: 0.7 }, { accord: 'floral', weight: 0.3 }],
  calone: [{ accord: 'aquatic', weight: 0.9 }, { accord: 'fresh', weight: 0.5 }],
  'sea notes': [{ accord: 'aquatic', weight: 0.9 }, { accord: 'fresh', weight: 0.6 }],
  algae: [{ accord: 'aquatic', weight: 0.8 }],
  linen: [{ accord: 'fresh', weight: 0.6 }, { accord: 'powdery', weight: 0.3 }],
  juniper: [{ accord: 'woody', weight: 0.5 }, { accord: 'fresh', weight: 0.4 }, { accord: 'green', weight: 0.3 }],
  cypress: [{ accord: 'woody', weight: 0.7 }, { accord: 'green', weight: 0.3 }],
  'pine needle': [{ accord: 'fresh', weight: 0.6 }, { accord: 'green', weight: 0.5 }, { accord: 'woody', weight: 0.3 }],
  angelica: [{ accord: 'green', weight: 0.5 }, { accord: 'powdery', weight: 0.3 }],
  hedione: [{ accord: 'floral', weight: 0.5 }, { accord: 'fresh', weight: 0.3 }],
  lavender: [{ accord: 'fougere', weight: 0.8 }, { accord: 'fresh', weight: 0.5 }, { accord: 'green', weight: 0.3 }],
  aldehydes: [{ accord: 'powdery', weight: 0.8 }, { accord: 'fresh', weight: 0.5 }],
  lotus: [{ accord: 'floral', weight: 0.6 }, { accord: 'aquatic', weight: 0.3 }],
  cyclamen: [{ accord: 'floral', weight: 0.7 }, { accord: 'fresh', weight: 0.3 }],
  // ---- floral ----
  rose: [{ accord: 'floral', weight: 0.9 }, { accord: 'powdery', weight: 0.2 }],
  jasmine: [{ accord: 'floral', weight: 0.95 }, { accord: 'sweet', weight: 0.2 }],
  'jasmine sambac': [{ accord: 'floral', weight: 0.95 }],
  'night blooming jasmine': [{ accord: 'floral', weight: 0.9 }],
  tuberose: [{ accord: 'floral', weight: 0.95 }, { accord: 'creamy', weight: 0.5 }, { accord: 'sweet', weight: 0.3 }],
  iris: [{ accord: 'powdery', weight: 0.7 }, { accord: 'floral', weight: 0.5 }],
  violet: [{ accord: 'powdery', weight: 0.7 }, { accord: 'floral', weight: 0.4 }],
  heliotrope: [{ accord: 'powdery', weight: 0.7 }, { accord: 'floral', weight: 0.5 }],
  'ylang ylang': [{ accord: 'floral', weight: 0.7 }, { accord: 'sweet', weight: 0.4 }],
  geranium: [{ accord: 'floral', weight: 0.6 }, { accord: 'green', weight: 0.4 }, { accord: 'fougere', weight: 0.3 }],
  magnolia: [{ accord: 'floral', weight: 0.8 }, { accord: 'green', weight: 0.3 }],
  peony: [{ accord: 'floral', weight: 0.85 }, { accord: 'powdery', weight: 0.2 }],
  honeysuckle: [{ accord: 'floral', weight: 0.8 }, { accord: 'sweet', weight: 0.4 }],
  orchid: [{ accord: 'floral', weight: 0.7 }, { accord: 'creamy', weight: 0.4 }, { accord: 'powdery', weight: 0.2 }],
  'african marigold': [{ accord: 'floral', weight: 0.6 }, { accord: 'green', weight: 0.3 }],
  'lily of the valley': [{ accord: 'floral', weight: 0.9 }, { accord: 'fresh', weight: 0.3 }],
  'floral notes': [{ accord: 'floral', weight: 0.9 }],
  'white flowers': [{ accord: 'floral', weight: 0.9 }],
  mahonial: [{ accord: 'floral', weight: 0.8 }],
  neroli: [{ accord: 'floral', weight: 0.6 }, { accord: 'citrus', weight: 0.4 }],
  'orange blossom': [{ accord: 'floral', weight: 0.9 }],
  carrot: [{ accord: 'powdery', weight: 0.4 }],
  // ---- woody / mossy ----
  sandalwood: [{ accord: 'woody', weight: 0.95 }, { accord: 'creamy', weight: 0.5 }],
  cedarwood: [{ accord: 'woody', weight: 0.95 }],
  vetiver: [{ accord: 'woody', weight: 0.9 }, { accord: 'smoky', weight: 0.3 }, { accord: 'green', weight: 0.3 }],
  oud: [{ accord: 'woody', weight: 0.95 }, { accord: 'resinous', weight: 0.6 }, { accord: 'smoky', weight: 0.4 }],
  'guaiac wood': [{ accord: 'woody', weight: 0.9 }, { accord: 'smoky', weight: 0.6 }],
  oakwood: [{ accord: 'woody', weight: 0.9 }, { accord: 'smoky', weight: 0.4 }],
  akigalawood: [{ accord: 'woody', weight: 0.85 }, { accord: 'resinous', weight: 0.3 }],
  'sycamore wood': [{ accord: 'woody', weight: 0.85 }],
  'dry wood': [{ accord: 'woody', weight: 0.9 }],
  wood: [{ accord: 'woody', weight: 0.9 }],
  papyrus: [{ accord: 'woody', weight: 0.8 }, { accord: 'green', weight: 0.3 }],
  patchouli: [{ accord: 'woody', weight: 0.85 }, { accord: 'resinous', weight: 0.5 }, { accord: 'green', weight: 0.3 }],
  oakmoss: [{ accord: 'woody', weight: 0.7 }, { accord: 'green', weight: 0.4 }, { accord: 'chypre', weight: 0.5 }],
  amberwood: [{ accord: 'woody', weight: 0.6 }, { accord: 'resinous', weight: 0.7 }, { accord: 'sweet', weight: 0.4 }],
  cashmeran: [{ accord: 'woody', weight: 0.6 }, { accord: 'powdery', weight: 0.5 }, { accord: 'resinous', weight: 0.3 }],
  mushroom: [{ accord: 'woody', weight: 0.3 }, { accord: 'smoky', weight: 0.4 }],
  // ---- oriental / spice / incense ----
  saffron: [{ accord: 'oriental', weight: 0.8 }, { accord: 'smoky', weight: 0.3 }],
  pepper: [{ accord: 'oriental', weight: 0.8 }],
  'pink pepper': [{ accord: 'oriental', weight: 0.7 }, { accord: 'fresh', weight: 0.3 }],
  'red pepper': [{ accord: 'oriental', weight: 0.75 }, { accord: 'smoky', weight: 0.2 }],
  cardamom: [{ accord: 'oriental', weight: 0.7 }, { accord: 'fresh', weight: 0.3 }],
  cinnamon: [{ accord: 'oriental', weight: 0.85 }, { accord: 'sweet', weight: 0.5 }],
  clove: [{ accord: 'oriental', weight: 0.8 }, { accord: 'smoky', weight: 0.3 }],
  nutmeg: [{ accord: 'oriental', weight: 0.7 }, { accord: 'sweet', weight: 0.3 }],
  ginger: [{ accord: 'oriental', weight: 0.6 }, { accord: 'citrus', weight: 0.3 }, { accord: 'fresh', weight: 0.3 }],
  'blue ginger': [{ accord: 'oriental', weight: 0.6 }, { accord: 'fresh', weight: 0.3 }],
  anise: [{ accord: 'sweet', weight: 0.5 }, { accord: 'oriental', weight: 0.5 }],
  liquorice: [{ accord: 'sweet', weight: 0.6 }, { accord: 'oriental', weight: 0.4 }],
  spice: [{ accord: 'oriental', weight: 0.8 }],
  incense: [{ accord: 'oriental', weight: 0.5 }, { accord: 'resinous', weight: 0.7 }, { accord: 'smoky', weight: 0.6 }],
  frankincense: [{ accord: 'resinous', weight: 0.7 }, { accord: 'smoky', weight: 0.5 }, { accord: 'oriental', weight: 0.3 }],
  myrrh: [{ accord: 'resinous', weight: 0.7 }, { accord: 'smoky', weight: 0.4 }],
  opoponax: [{ accord: 'resinous', weight: 0.7 }, { accord: 'sweet', weight: 0.3 }],
  // ---- resinous / amber ----
  labdanum: [{ accord: 'resinous', weight: 0.8 }, { accord: 'smoky', weight: 0.2 }, { accord: 'sweet', weight: 0.3 }],
  benzoin: [{ accord: 'resinous', weight: 0.8 }, { accord: 'sweet', weight: 0.5 }, { accord: 'gourmand', weight: 0.4 }],
  'balsam of peru': [{ accord: 'resinous', weight: 0.6 }, { accord: 'sweet', weight: 0.5 }],
  amber: [{ accord: 'resinous', weight: 0.85 }, { accord: 'sweet', weight: 0.4 }, { accord: 'oriental', weight: 0.3 }],
  // ---- smoke / leather / animal ----
  tobacco: [{ accord: 'smoky', weight: 0.8 }, { accord: 'sweet', weight: 0.3 }, { accord: 'oriental', weight: 0.4 }],
  smoke: [{ accord: 'smoky', weight: 0.95 }],
  birch: [{ accord: 'smoky', weight: 0.8 }, { accord: 'woody', weight: 0.5 }],
  leather: [{ accord: 'smoky', weight: 0.6 }, { accord: 'animal', weight: 0.6 }],
  suede: [{ accord: 'smoky', weight: 0.4 }, { accord: 'animal', weight: 0.4 }, { accord: 'powdery', weight: 0.3 }],
  musk: [{ accord: 'animal', weight: 0.85 }, { accord: 'powdery', weight: 0.5 }],
  ambrette: [{ accord: 'animal', weight: 0.7 }, { accord: 'powdery', weight: 0.4 }],
  ambroxan: [{ accord: 'animal', weight: 0.6 }, { accord: 'resinous', weight: 0.5 }, { accord: 'woody', weight: 0.3 }],
  ambergris: [{ accord: 'animal', weight: 0.7 }, { accord: 'resinous', weight: 0.4 }],
  // ---- gourmand / sweet ----
  vanilla: [{ accord: 'gourmand', weight: 0.85 }, { accord: 'sweet', weight: 0.9 }],
  'tonka bean': [{ accord: 'gourmand', weight: 0.8 }, { accord: 'sweet', weight: 0.7 }],
  praline: [{ accord: 'gourmand', weight: 0.9 }, { accord: 'sweet', weight: 0.9 }],
  marshmallow: [{ accord: 'gourmand', weight: 0.8 }, { accord: 'sweet', weight: 0.8 }],
  chocolate: [{ accord: 'gourmand', weight: 0.85 }, { accord: 'sweet', weight: 0.8 }],
  coffee: [{ accord: 'gourmand', weight: 0.75 }, { accord: 'smoky', weight: 0.3 }],
  cognac: [{ accord: 'sweet', weight: 0.5 }, { accord: 'gourmand', weight: 0.6 }, { accord: 'woody', weight: 0.3 }],
  rum: [{ accord: 'sweet', weight: 0.6 }, { accord: 'gourmand', weight: 0.6 }],
  almond: [{ accord: 'sweet', weight: 0.6 }, { accord: 'gourmand', weight: 0.5 }],
  'brown sugar': [{ accord: 'sweet', weight: 0.8 }, { accord: 'gourmand', weight: 0.7 }],
  sand: [{ accord: 'aquatic', weight: 0.3 }, { accord: 'woody', weight: 0.2 }],
}

/**
 * Derive distinct accord names from a perfume's notes (canonical keys or raw
 * display names — matching normalizes first). Presence scoring: one entry per
 * accord, regardless of how many notes or weights hit it (`features.ts` scores
 * accords at 1.0). Order is stable (first-seen in the input).
 */
export function accordsForNotes(notes: readonly string[]): string[] {
  return accordStrengths(notes).map((a) => a.accord)
}

/**
 * Distinct accords with their STRENGTH = the max weight seen across the input
 * notes (per plan's NOTE_ACCORD_MAP semantics: a note that IS an accord scores
 * its map weight; many notes hitting the same accord keep the strongest). Used
 * by the ingest pipeline to populate `fragrance_accords.strength`.
 */
export function accordStrengths(notes: readonly string[]): ReadonlyArray<{ accord: string; strength: number }> {
  const best = new Map<string, number>()
  for (const raw of notes) {
    const matches = NOTE_ACCORD_MAP[normalizeNote(raw) ?? raw]
    if (!matches) continue
    for (const { accord, weight } of matches) {
      best.set(accord, Math.max(best.get(accord) ?? 0, weight))
    }
  }
  return [...best.entries()]
    .map(([accord, strength]) => ({ accord, strength }))
}
