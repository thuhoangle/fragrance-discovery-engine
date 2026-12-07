import type { PigmentFamily } from '@fde/domain'

/**
 * Static class maps for the ten note-family pigments, keyed by the domain's
 * `PigmentFamily` union so a new family in `vocab.ts` fails the typecheck here.
 * Tailwind only compiles class names it can see as literals — a dynamic
 * `bg-pig-${family}` would silently generate nothing.
 */

export const FAMILY_PIGMENT_BG: Record<PigmentFamily, string> = {
  citrus: 'bg-pig-citrus',
  fruity: 'bg-pig-fruity',
  fresh: 'bg-pig-fresh',
  whiteflower: 'bg-pig-whiteflower',
  spices: 'bg-pig-spices',
  woods: 'bg-pig-woods',
  leather: 'bg-pig-leather',
  amber: 'bg-pig-amber',
  gourmand: 'bg-pig-gourmand',
  animalic: 'bg-pig-animalic',
}

/** Text on the fill: the four deep pigments host paper, the light six host ink. */
export const FAMILY_PIGMENT_TEXT: Record<PigmentFamily, 'text-paper' | 'text-ink'> = {
  citrus: 'text-ink',
  fruity: 'text-ink',
  fresh: 'text-paper',
  whiteflower: 'text-ink',
  spices: 'text-paper',
  woods: 'text-paper',
  leather: 'text-paper',
  amber: 'text-ink',
  gourmand: 'text-ink',
  animalic: 'text-ink',
}
