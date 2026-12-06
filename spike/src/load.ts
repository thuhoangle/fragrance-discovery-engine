// CSV loading. Keep it dead simple: parse rows, normalize fields, dedupe
// identical (brand, name) rows which the dataset contains.

import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { cleanText, isNA, normalizeNote, normalizeToken, splitList, type NoteLayer } from './normalize';

export interface Perfume {
  /** 0-based index into the deduped array; used as the identity for similarity. */
  index: number;
  brand: string;
  name: string;
  releaseYear?: number;
  concentration?: string;
  ratingValue?: number;
  ratingCount: number;
  perfumers?: string;
  url: string;
  /** position -> list of normalized note names */
  notes: Record<NoteLayer, string[]>;
  /** normalized accord names */
  accords: string[];
}

const NOTE_COLUMNS: [NoteLayer, string][] = [
  ['top', 'Top_Notes'],
  ['middle', 'Middle_Notes'],
  ['base', 'Base_Notes'],
];

function toNumber(v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  const t = v.trim();
  if (t === '' || isNA(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export function loadPerfumes(path: string): Perfume[] {
  const raw = readFileSync(path, 'utf-8');
  const records = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    bom: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const seen = new Map<string, number>();
  const perfumes: Perfume[] = [];

  const countNotes = (p: Perfume) => p.notes.top.length + p.notes.middle.length + p.notes.base.length;

  for (const r of records) {
    const brand = cleanText(r['Brand']);
    const name = cleanText(r['Name']);
    if (!brand || !name) continue;

    // dedupe identical (brand, name) rows — the dataset repeats rows per year/release.
    // Token-order-insensitive key ("Dior Sauvage 2015…" == "Sauvage Dior 2015…").
    // Keep the richest row: most notes, then most ratings.
    const key = `${normalizeToken(brand)}|${normalizeToken(name).split(' ').sort().join(' ')}`;

    const notes = { top: [], middle: [], base: [] } as Record<NoteLayer, string[]>;
    for (const [layer, col] of NOTE_COLUMNS) {
      notes[layer] = splitList(r[col]).map(normalizeNote);
    }
    const accords = splitList(r['Main_Accords'])
      .map(normalizeToken)
      .filter((a) => a !== 'main accords' && a !== 'na'); // garbage token seen in the data

    const perfume: Perfume = {
      index: 0,
      brand,
      name,
      releaseYear: toNumber(r['Release_Year']),
      concentration: cleanText(r['Concentration']),
      ratingValue: toNumber(r['Rating_Value']),
      ratingCount: toNumber(r['Rating_Count']) ?? 0,
      perfumers: cleanText(r['Perfumers']),
      url: r['URL'] ?? '',
      notes,
      accords,
    };

    const existing = seen.get(key);
    if (existing === undefined) {
      seen.set(key, perfumes.length);
      perfume.index = perfumes.length;
      perfumes.push(perfume);
    } else {
      const cur = perfumes[existing]!;
      if (countNotes(perfume) > countNotes(cur) || (countNotes(perfume) === countNotes(cur) && perfume.ratingCount > cur.ratingCount)) {
        perfume.index = existing;
        perfumes[existing] = perfume;
      }
    }
  }
  return perfumes;
}