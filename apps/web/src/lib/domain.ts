/**
 * Web ↔ domain bridge. Wire point for slice ②: the SPA now imports the shared
 * domain package. `starterToDomain` maps the UI's local stub into the domain
 * `Perfume` model so both sides share one type before the API lands.
 *
 * The web family ids (woods/fresh/…) are NOT valid accord tokens (woody/fougere
 * …), so we remap them — otherwise family/dims would silently be null.
 */
import { POSITION_WEIGHTS, type NoteLayer, type Perfume } from '@fde/domain'
import { STARTER, type FamilyId } from '@/data'

/** Position weights live in the domain package — re-export for theme tooling. */
export const WEB_POSITION_WEIGHTS = POSITION_WEIGHTS

const FAMILY_TO_ACCORD: Record<FamilyId, string> = {
  spices: 'spicy',
  gourmand: 'gourmand',
  whiteflower: 'floral',
  animalic: 'animal',
  woods: 'woody',
  fresh: 'fresh',
  citrus: 'citrus',
}

export function starterToDomain(): Perfume[] {
  return STARTER.map((p) => ({
    id: p.id,
    brand: p.brand,
    name: p.name,
    releaseYear: p.year,
    concentration: p.concentration,
    notes: { top: [], middle: [], base: [] } as Record<NoteLayer, string[]>,
    // placeholder: one accord until the real seed corpus feeds the API
    accords: [FAMILY_TO_ACCORD[p.family]],
  }))
}
