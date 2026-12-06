import { describe, it, expect } from 'vitest';
import { buildFeatures } from '../src/features';
import type { Perfume } from '../src/load';

function perfume(idx: number, notes: Record<string, string[]>, accords: string[]): Perfume {
  return {
    index: idx,
    brand: 'B',
    name: `P${idx}`,
    ratingCount: 0,
    url: '',
    notes: { top: notes['top'] ?? [], middle: notes['middle'] ?? [], base: notes['base'] ?? [] },
    accords,
  };
}

describe('buildFeatures', () => {
  it('weights rare notes more than common notes (tf-idf)', () => {
    // musk appears in both perfumes, osmanthus only in one
    const perfumes = [
      perfume(0, { base: ['musk', 'osmanthus'] }, []),
      perfume(1, { base: ['musk'] }, []),
    ];
    const { vectors, idf } = buildFeatures(perfumes);
    expect(idf.get('osmanthus')!).toBeGreaterThan(idf.get('musk')!);
    // same layer (base -> same position weight), so idf difference shows in the vector
    expect(vectors[0]!.notes['osmanthus']!).toBeGreaterThan(vectors[0]!.notes['musk']!);
  });

  it('gives base notes more position weight than top notes', () => {
    const perfumes = [perfume(0, { top: ['bergamot'], base: ['musk'] }, [])];
    const { vectors } = buildFeatures(perfumes);
    const v = vectors[0]!;
    // same idf (both df=1), so position weight dominates
    expect(v.notes['musk']!).toBeGreaterThan(v.notes['bergamot']!);
  });

  it('uses the strongest layer when a note appears in several', () => {
    const perfumes = [perfume(0, { top: ['rose'], base: ['rose'] }, [])];
    const { vectors, idf } = buildFeatures(perfumes);
    // base weight (1.0) wins over top weight (0.5)
    expect(vectors[0]!.notes['rose']).toBeCloseTo(idf.get('rose')!, 9);
  });

  it('derives family from the first family-like accord', () => {
    const perfumes = [perfume(0, {}, ['sweet', 'woody', 'citrus'])];
    const { vectors } = buildFeatures(perfumes);
    expect(vectors[0]!.family).toBe('woody');
  });

  it('leaves family undefined when no family accord is present', () => {
    const perfumes = [perfume(0, {}, ['sweet', 'creamy'])];
    const { vectors } = buildFeatures(perfumes);
    expect(vectors[0]!.family).toBeUndefined();
  });

  it('computes dimensions as the mean of accord loadings', () => {
    const fresh = perfume(0, {}, ['citrus', 'aquatic']);
    const warm = perfume(1, {}, ['gourmand', 'oriental']);
    const { vectors } = buildFeatures([fresh, warm]);
    expect(vectors[0]!.dims![0]).toBeLessThan(0); // fresh side
    expect(vectors[1]!.dims![0]).toBeGreaterThan(0); // warm side
    expect(vectors[0]!.dims![1]).toBeLessThan(0); // clean side
  });

  it('returns null dims when no accord has a loading', () => {
    const perfumes = [perfume(0, {}, ['synthetic'])];
    const { vectors } = buildFeatures(perfumes);
    expect(vectors[0]!.dims).toBeNull();
  });

  it('computes completeness from note count and accord presence', () => {
    const rich = perfume(0, { base: ['a', 'b', 'c'] }, ['woody']);
    const poor = perfume(1, {}, []);
    const { vectors } = buildFeatures([rich, poor]);
    expect(vectors[0]!.completeness).toBeCloseTo(0.5 * 0.3 + 0.5, 9); // 3 notes -> 0.3, accords -> +0.5
    expect(vectors[1]!.completeness).toBe(0);
  });
});