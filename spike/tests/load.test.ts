import { describe, it, expect } from 'vitest';
import { loadFromRecords } from '../src/load';

function rec(over: Record<string, string> = {}): Record<string, string> {
  return {
    Brand: 'Dior',
    Name: 'Sauvage Eau de Toilette',
    Concentration: 'Eau de Toilette',
    Top_Notes: 'bergamot, pepper',
    Middle_Notes: 'lavender',
    Base_Notes: 'ambroxan',
    Main_Accords: 'spicy, fresh',
    Rating_Value: '4.1',
    Rating_Count: '42',
    Release_Year: '2015',
    URL: '',
    ...over,
  };
}

describe('corpus hygiene', () => {
  it('drops product-variant rows (aftershave lotions, mists, candles…)', () => {
    const rows = [
      rec(),
      rec({ Name: 'Acqua di Giò pour Homme Lotion Après-Rasage', Concentration: 'Lotion Après-Rasage' }),
      rec({ Name: 'Cool Water Body Mist', Concentration: 'Body Mist' }),
      rec({ Name: 'Fancy Shower Gel', Concentration: 'Shower Gel' }),
      rec({ Name: 'Candle No 5', Concentration: 'Candle' }),
    ];
    const out = loadFromRecords(rows);
    expect(out.length).toBe(1);
    expect(out[0]!.name).toBe('Sauvage Eau de Toilette');
  });

  it('keeps legitimate perfumes whose names merely contain common words', () => {
    const rows = [rec({ Name: 'Silver Smoke' }), rec({ Name: 'After Rain' }), rec({ Name: 'Gelée de Fleurs' })];
    expect(loadFromRecords(rows).length).toBe(3);
  });
});

describe('product-line dedupe', () => {
  it('merges concentration/year variants of the same scent line, keeping the richest', () => {
    const rows = [
      rec({ Name: 'Sauvage Eau de Toilette', Base_Notes: 'ambroxan', Rating_Count: '42' }),
      rec({ Name: 'Sauvage Parfum 2019', Rating_Count: '707', Base_Notes: 'ambroxan, sandalwood, vanilla, nutmeg' }),
    ];
    const out = loadFromRecords(rows);
    expect(out.length).toBe(1);
    expect(out[0]!.name).toContain('Parfum'); // richest row wins
    expect(out[0]!.notes.base).toEqual(['ambroxan', 'sandalwood', 'vanilla', 'nutmeg']);
  });

  it('does NOT merge Eau Sauvage into Sauvage', () => {
    const rows = [rec({ Name: 'Sauvage Eau de Toilette' }), rec({ Name: 'Eau Sauvage', Base_Notes: 'vetiver' })];
    expect(loadFromRecords(rows).length).toBe(2);
  });

  it('does NOT merge flankers with intensity modifiers', () => {
    const rows = [rec({ Name: 'Dior Homme' }), rec({ Name: 'Dior Homme Intense' })];
    expect(loadFromRecords(rows).length).toBe(2);
  });

  it('merges N 5 Eau de Parfum with N 5 Eau de Toilette', () => {
    const rows = [
      rec({ Brand: 'Chanel', Name: 'N 5 Eau de Toilette', Base_Notes: 'sandalwood' }),
      rec({ Brand: 'Chanel', Name: 'N 5 Eau de Parfum', Rating_Count: '999', Base_Notes: 'sandalwood, vanilla' }),
    ];
    const out = loadFromRecords(rows);
    expect(out.length).toBe(1);
    expect(out[0]!.name).toContain('Parfum');
  });

  it('keeps distinct scents of one brand separate', () => {
    const rows = [
      rec({ Name: 'Sauvage Eau de Toilette' }),
      rec({ Name: 'Sauvage Elixir', Main_Accords: 'spicy, aromatic' }),
      rec({ Name: 'Fahrenheit', Base_Notes: 'leather' }),
    ];
    expect(loadFromRecords(rows).length).toBe(3);
  });
});