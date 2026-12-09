import type { CorpusReviewApi } from '@/lib/api'
import { AVENTUS } from './fixtures'

const aventus = {
  slug: AVENTUS.api.slug,
  name: AVENTUS.api.name,
  brand: AVENTUS.api.brand,
  noteCount: 5,
}

/** A small corpus report with one row in each list the page shows. */
export const REVIEW: CorpusReviewApi = {
  counts: { total: 940, active: 785, pending: 0, merged: 155 },
  testStubs: [{ slug: 'rls-test-abc123', name: 'RLS Test Fragrance', brand: '', noteCount: 0 }],
  merged: {
    total: 155,
    dangling: [
      { slug: 'aventus-portrait', name: 'Aventus (portrait)', brand: 'Creed', noteCount: 5, mergedInto: null },
    ],
  },
  noNotes: [],
  thinNotes: [{ ...aventus, noteCount: 3 }],
  noConcentration: [aventus],
  noFamily: [],
}
