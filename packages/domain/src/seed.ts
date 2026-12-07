/**
 * STUB seed corpus — small enough to exercise the math and the API without a
 * real database. Notes/accords are hand-authored to roughly match each
 * fragrance; accords are educated guesses (the real dataset lives in spike/
 * data; Supabase seeding is slice ③). Delete once real data lands.
 */
import type { Perfume } from './types'

export const SEED: Perfume[] = [
  {
    id: 'sycomore',
    brand: 'Chanel',
    name: 'Sycomore',
    releaseYear: 2008,
    concentration: 'Eau de Parfum',
    notes: { top: ['juniper', 'cypress'], middle: ['cypress'], base: ['vetiver', 'sandalwood', 'cedar', 'moss'] },
    accords: ['woody', 'smoky'],
  },
  {
    id: 'santal33',
    brand: 'Le Labo',
    name: 'Santal 33',
    releaseYear: 2011,
    concentration: 'Eau de Parfum',
    notes: { top: ['cardamom'], middle: ['iris'], base: ['sandalwood', 'cedar', 'leather', 'amber'] },
    accords: ['woody', 'smoky', 'oriental'],
  },
  {
    id: 'encre-noire',
    brand: 'Lalique',
    name: 'Encre Noire',
    releaseYear: 2006,
    concentration: 'Eau de Toilette',
    notes: { top: ['cypress'], middle: ['vetiver'], base: ['vetiver', 'musk', 'cedar'] },
    accords: ['woody'],
  },
  {
    id: 'vetiver-extraordinaire',
    brand: 'Frédéric Malle',
    name: 'Vétiver Extraordinaire',
    releaseYear: 2002,
    concentration: 'Eau de Parfum',
    notes: { top: ['bergamot'], middle: ['vetiver'], base: ['vetiver', 'oud', 'cedar'] },
    accords: ['woody', 'spicy'],
  },
  {
    id: 'terre',
    brand: "Hermès",
    name: "Terre d'Hermès",
    releaseYear: 2006,
    concentration: 'Eau de Toilette',
    notes: { top: ['orange', 'grapefruit'], middle: ['pepper'], base: ['cedar', 'vetiver', 'patchouli'] },
    accords: ['citrus', 'woody'],
  },
  {
    id: 'sauvage',
    brand: 'Dior',
    name: 'Sauvage',
    releaseYear: 2015,
    concentration: 'Eau de Toilette',
    notes: { top: ['bergamot', 'pepper'], middle: ['ambroxan'], base: ['musk', 'lavender'] },
    accords: ['fougere', 'aquatic'],
  },
  {
    id: 'aventus',
    brand: 'Creed',
    name: 'Aventus',
    releaseYear: 2010,
    concentration: 'Eau de Parfum',
    notes: { top: ['pineapple', 'bergamot'], middle: ['jasmine'], base: ['musk', 'moss', 'patchouli'] },
    accords: ['fruity', 'woody', 'chypre'],
  },
  {
    id: 'lavie-est-belle',
    brand: 'Lancôme',
    name: 'La Vie est Belle',
    releaseYear: 2012,
    concentration: 'Eau de Parfum',
    notes: { top: ['blackcurrant', 'pear'], middle: ['iris', 'orange blossom'], base: ['vanilla', 'praline', 'tonka'] },
    accords: ['gourmand', 'oriental'],
  },
  {
    id: 'no5',
    brand: 'Chanel',
    name: 'N°5',
    releaseYear: 1986,
    concentration: 'Eau de Parfum',
    notes: { top: ['aldehydes', 'neroli'], middle: ['jasmine', 'rose', 'ylang'], base: ['sandalwood', 'musk', 'vanilla'] },
    accords: ['floral', 'aldehydic'],
  },
  {
    id: 'shalimar',
    brand: 'Guerlain',
    name: 'Shalimar',
    releaseYear: 1925,
    concentration: 'Eau de Toilette',
    notes: { top: ['bergamot', 'lemon'], middle: ['iris', 'rose'], base: ['vanilla', 'tonka', 'opopanax'] },
    accords: ['oriental', 'gourmand'],
  },
]
