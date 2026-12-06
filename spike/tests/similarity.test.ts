import { describe, it, expect } from 'vitest';
import { similarity, cosine, SIM_WEIGHTS } from '../src/similarity';
import type { FeatureVector } from '../src/features';
import type { Perfume } from '../src/load';

const NO_NOTES = { top: [], middle: [], base: [] };

function perfume(idx: number, over: Partial<Perfume> = {}): Perfume {
  return { index: idx, brand: 'Brand', name: `Perfume ${idx}`, ratingCount: 0, url: '', notes: NO_NOTES, accords: [], ...over };
}

function vec(
  idx: number,
  o: { accords?: Record<string, number>; notes?: Record<string, number>; family?: string; dims?: [number, number] | null; completeness?: number },
): FeatureVector {
  return {
    perfume: perfume(idx),
    accords: o.accords ?? {},
    notes: o.notes ?? {},
    family: o.family,
    dims: o.dims === undefined ? null : o.dims,
    completeness: o.completeness ?? 1,
  };
}

describe('cosine', () => {
  it('is 1 for identical non-empty vectors', () => {
    expect(cosine({ a: 1, b: 2 }, { a: 1, b: 2 })).toBeCloseTo(1, 12);
  });
  it('is null when either side is empty', () => {
    expect(cosine({}, { a: 1 })).toBeNull();
    expect(cosine({ a: 1 }, {})).toBeNull();
    expect(cosine({}, {})).toBeNull();
  });
  it('ignores non-shared keys', () => {
    const c = cosine({ a: 1 }, { b: 1 })!;
    expect(c).toBeCloseTo(0, 12);
  });
});

describe('similarity', () => {
  it('is symmetric', () => {
    const a = vec(0, { accords: { vanilla: 1 }, notes: { vanilla: 1 } });
    const b = vec(1, { accords: { vanilla: 1, musk: 1 }, notes: { vanilla: 0.9, rose: 0.8 } });
    expect(similarity(a, b).score).toBeCloseTo(similarity(b, a).score, 12);
  });

  it('returns ~1 for a perfume compared with itself when all data is known', () => {
    const a = vec(0, {
      accords: { vanilla: 1, musk: 1 },
      notes: { vanilla: 1, iris: 0.8 },
      family: 'gourmand',
      dims: [0.6, 0.4],
    });
    expect(similarity(a, a).score).toBeCloseTo(1, 9);
  });

  it('self-comparison with unknown family/dims is 0.85, not 1 — missing data is neutral, not identical', () => {
    const a = vec(0, { accords: { vanilla: 1 }, notes: { vanilla: 1 } }); // family + dims unknown
    expect(similarity(a, a).score).toBeCloseTo(0.4 + 0.3 + 0.15 * 0.5 + 0.15 * 0.5, 9);
  });

  it('keeps scores within [0, 1]', () => {
    const vs = [
      vec(0, { accords: { citrus: 1 }, notes: { lemon: 1 }, family: 'citrus', dims: [-0.7, -0.4] }),
      vec(1, { accords: { gourmand: 1, sweet: 1 }, notes: { vanilla: 0.5, tonka: 1 }, family: 'gourmand', dims: [0.8, 0.4] }),
      vec(2, { accords: {}, notes: {}, completeness: 0 }),
    ];
    for (const a of vs) {
      for (const b of vs) {
        const s = similarity(a, b).score;
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
        expect(Number.isFinite(s)).toBe(true);
      }
    }
  });

  it('does not crash on a missing accord block and treats it as unknown, not dissimilar', () => {
    const a = vec(0, { accords: { citrus: 1 }, notes: { lemon: 1 } });
    const b = vec(1, { accords: {}, notes: { lemon: 1, bergamot: 0.8 } });
    const r = similarity(a, b);
    expect(Number.isFinite(r.score)).toBe(true);
    expect(r.components.accords).toBe(0.5);
    // notes still contribute normally
    expect(r.components.notes).toBeGreaterThan(0);
  });

  it('treats two missing notes blocks as unknown (0.5), not zero', () => {
    const a = vec(0, { accords: { citrus: 1 }, notes: {} });
    const b = vec(1, { accords: { citrus: 1 }, notes: {} });
    expect(similarity(a, b).components.notes).toBe(0.5);
  });

  it('low completeness lowers the score', () => {
    const a = vec(0, { accords: { citrus: 1, floral: 1 }, notes: { lemon: 1, jasmine: 1, iris: 0.8 } });
    const full = vec(1, { accords: { citrus: 1, floral: 1 }, notes: { lemon: 1, jasmine: 1, iris: 0.8 }, completeness: 1 });
    const thin = vec(2, { accords: { citrus: 1, floral: 1 }, notes: { lemon: 1, jasmine: 1, iris: 0.8 }, completeness: 0.25 });
    expect(similarity(a, thin).score).toBeLessThan(similarity(a, full).score);
    expect(similarity(a, thin).penalty).toBe(0.25);
  });

  it('same family scores higher than a different family', () => {
    const a = vec(0, { accords: { woody: 1 }, notes: { cedar: 1 }, family: 'woody' });
    const same = vec(1, { accords: { woody: 1 }, notes: { cedar: 1 }, family: 'woody' });
    const diff = vec(2, { accords: { woody: 1 }, notes: { cedar: 1 }, family: 'floral' });
    expect(similarity(a, same).score).toBeGreaterThan(similarity(a, diff).score);
  });

  it('known families beat unknown (neutral 0.5)', () => {
    const a = vec(0, { accords: { woody: 1 }, notes: { cedar: 1 }, family: 'woody' });
    const unknown = vec(1, { accords: { woody: 1 }, notes: { cedar: 1 }, family: undefined });
    const same = vec(2, { accords: { woody: 1 }, notes: { cedar: 1 }, family: 'woody' });
    expect(similarity(a, unknown).score).toBeLessThan(similarity(a, same).score);
  });

  it('closer dimensions score higher; missing dims are neutral 0.5', () => {
    const a = vec(0, { accords: { citrus: 1 }, notes: { lemon: 1 }, dims: [0.1, 0] });
    const near = vec(1, { accords: { citrus: 1 }, notes: { lemon: 1 }, dims: [0.2, 0.1] });
    const far = vec(2, { accords: { citrus: 1 }, notes: { lemon: 1 }, dims: [0.9, 0.9] });
    const nodims = vec(3, { accords: { citrus: 1 }, notes: { lemon: 1 }, dims: null });
    expect(similarity(a, near).score).toBeGreaterThan(similarity(a, far).score);
    expect(similarity(a, nodims).components.dims).toBe(0.5);
  });

  it('respects custom weights', () => {
    const a = vec(0, { accords: { citrus: 1 }, notes: { lemon: 1 } });
    const b = vec(1, { accords: { citrus: 1 }, notes: {} });
    const notesOnly = { ...SIM_WEIGHTS, notes: 0.6, accords: 0.1 };
    const accordsOnly = { ...SIM_WEIGHTS, notes: 0.1, accords: 0.6 };
    expect(similarity(a, b, notesOnly).score).toBeLessThan(similarity(a, b, accordsOnly).score);
  });
});