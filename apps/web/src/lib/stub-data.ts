/**
 * STUB DATA — local only, slice ① placeholder.
 *
 * ⚠️ There is no real data source yet: the Hono API + Supabase arrive in
 * slices ② / ③. Everything in this module is fake, hand-written, and exists
 * only so the route skeletons have something to render. It must NEVER be
 * wired to anything real, and it should be deleted when the API lands.
 */

export type PigmentFamily =
  | 'spices'
  | 'gourmand'
  | 'whiteflower'
  | 'animalic'
  | 'woods'
  | 'fresh'
  | 'citrus'

export interface StubPerfume {
  id: string
  name: string
  house: string
  family: PigmentFamily
  notes: string[]
}

export const STUB_PERFUMES: StubPerfume[] = [
  { id: 'eau-duelle', name: 'Eau Duelle', house: 'Diptyque', family: 'spices', notes: ['vanilla', 'juniper', 'saffron'] },
  { id: 'aventus-creed', name: 'Aventus', house: 'Creed', family: 'fresh', notes: ['pineapple', 'birch', 'musk'] },
  { id: 'luna-rossa-carbon-prada', name: 'Luna Rossa Carbon', house: 'Prada', family: 'fresh', notes: ['bergamot', 'lavender', 'mineral'] },
  { id: 'sauvage-dior', name: 'Sauvage', house: 'Dior', family: 'fresh', notes: ['calabrian bergamot', 'ambroxan', 'pepper'] },
  { id: 'oud-wood-tom-ford', name: 'Oud Wood', house: 'Tom Ford', family: 'woods', notes: ['oud', 'sandalwood', 'cardamom'] },
  { id: 'tam-dao-diptyque', name: 'Tam Dao', house: 'Diptyque', family: 'woods', notes: ['sandalwood', 'cedar', 'coriander'] },
  { id: 'gypsy-water-byredo', name: 'Gypsy Water', house: 'Byredo', family: 'woods', notes: ['juniper', 'pine', 'sand'] },
  { id: 'neroli-portofino-tom-ford', name: 'Neroli Portofino', house: 'Tom Ford', family: 'citrus', notes: ['neroli', 'bergamot', 'amber'] },
  { id: 'baccarat-rouge-540-maison-francis-kurkdjian', name: 'Baccarat Rouge 540', house: 'Maison Francis Kurkdjian', family: 'gourmand', notes: ['saffron', 'cedar', 'amberwood'] },
  { id: 'not-a-perfume-juliette-has-a-gun', name: 'Not A Perfume', house: 'Juliette Has a Gun', family: 'animalic', notes: ['cetalox'] },
] as const