import { describe, it, expect } from 'vitest';
import { normalizeToken, normalizeNote, splitList, isNA, POSITION_WEIGHTS } from '../src/normalize';

describe('normalizeToken', () => {
  it('lowercases, trims and collapses punctuation', () => {
    expect(normalizeToken('  Bergamot ')).toBe('bergamot');
    expect(normalizeToken('Lily-of-the-Valley')).toBe('lily of the valley');
    expect(normalizeToken('Ylang-ylang')).toBe('ylang ylang');
    expect(normalizeToken('Eau de Parfum')).toBe('eau de parfum');
  });
  it('strips diacritics so accented words match accent-less queries', () => {
    expect(normalizeToken('Lancôme')).toBe('lancome');
    expect(normalizeToken('Acqua di Giò')).toBe('acqua di gio');
    expect(normalizeToken('Fougère')).toBe('fougere');
  });
});

describe('normalizeNote + aliases', () => {
  it('maps known alias variants to their canonical form', () => {
    expect(normalizeNote('Waterlily')).toBe('water lily');
    expect(normalizeNote('Sourmilk')).toBe('sour milk');
    expect(normalizeNote('Ambrox')).toBe('ambroxan');
  });
  it('leaves genuinely different notes alone', () => {
    expect(normalizeNote('Clover')).toBe('clover');
    expect(normalizeNote('Peach blossom')).toBe('peach blossom');
    expect(normalizeNote('Pear blossom')).toBe('pear blossom');
  });
});

describe('rootNote — same-concept variants must match (spike finding: DHI has "Florentine Iris Absolute", VUI has plain "iris")', () => {
  it('strips harvest/marketing suffixes', () => {
    expect(normalizeNote('Iris Absolute')).toBe('iris');
    expect(normalizeNote('Rose Absolu')).toBe('rose');
    expect(normalizeNote('Sandalwood Essential Oil')).toBe('sandalwood');
  });
  it('drops one leading provenance word', () => {
    expect(normalizeNote('Florentine Iris Absolute')).toBe('iris');
    expect(normalizeNote('Virginian Cedar')).toBe('cedar');
    expect(normalizeNote('Turkish Delight')).toBe('delight'); // provenance word, not scent word
    expect(normalizeNote('Bulgarian Rose Essence')).toBe('rose');
  });
  it('does NOT drop scent words — white musk stays distinct from musk', () => {
    expect(normalizeNote('White Musk')).toBe('white musk');
    expect(normalizeNote('Black Pepper')).toBe('black pepper');
  });
  it('applies before alias lookup', () => {
    expect(normalizeNote('Ambrox')).toBe('ambroxan');
  });
});

describe('splitList / isNA', () => {
  it('splits on commas and filters empty pieces', () => {
    expect(splitList('Bergamot, Lemon, Orange')).toEqual(['Bergamot', 'Lemon', 'Orange']);
  });
  it('returns [] for missing or NA cells', () => {
    expect(splitList(null)).toEqual([]);
    expect(splitList(undefined)).toEqual([]);
    expect(splitList('')).toEqual([]);
    expect(splitList('NA')).toEqual([]);
    expect(splitList('Na')).toEqual([]);
  });
  it('isNA catches the dataset missing-marker values', () => {
    expect(isNA('NA')).toBe(true);
    expect(isNA('N/A')).toBe(true);
    expect(isNA('nan')).toBe(true);
    expect(isNA('Musk')).toBe(false);
  });
});

describe('POSITION_WEIGHTS', () => {
  it('matches the plan: base 1.0, heart 0.8, top 0.5', () => {
    expect(POSITION_WEIGHTS.base).toBe(1.0);
    expect(POSITION_WEIGHTS.middle).toBe(0.8);
    expect(POSITION_WEIGHTS.top).toBe(0.5);
  });
});