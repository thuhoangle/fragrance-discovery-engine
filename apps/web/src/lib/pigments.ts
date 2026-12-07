import type { PigmentFamily } from '@/lib/stub-data'

/**
 * Static class maps for the seven note-family pigments.
 * Tailwind only compiles class names it can see as literals — a dynamic
 * `bg-pig-${family}` would silently generate nothing. Keep the mapping here
 * so every route shares one source of truth.
 */

/** Fill class per family (deep three host paper text, light four host ink). */
export const FAMILY_PIGMENT_BG: Record<PigmentFamily, string> = {
  spices: 'bg-pig-spices',
  gourmand: 'bg-pig-gourmand',
  whiteflower: 'bg-pig-whiteflower',
  animalic: 'bg-pig-animalic',
  woods: 'bg-pig-woods',
  fresh: 'bg-pig-fresh',
  citrus: 'bg-pig-citrus',
}

/** Text class on top of the family fill (AA-darkened three vs light four). */
export const FAMILY_PIGMENT_TEXT: Record<PigmentFamily, string> = {
  spices: 'text-paper',
  gourmand: 'text-ink',
  whiteflower: 'text-ink',
  animalic: 'text-ink',
  woods: 'text-paper',
  fresh: 'text-paper',
  citrus: 'text-ink',
}