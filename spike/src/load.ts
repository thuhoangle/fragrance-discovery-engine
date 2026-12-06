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

/**
 * Corpus hygiene (external-review finding): rows that are NOT the perfume itself —
 * aftershave lotions, body mists, candles, shower gels, deodorants — share the
 * product line's notes/accords and steal rank 1 as "similar" with perfect scores.
 * Tested against the actual data; ~4% of rows match.
 */
const PRODUCT_DROP =
  /\b(lotion|after shave|apres rasage|balm|deodorant|shav|mist|candle|roll on|cream|shower|soap|gel|perfume oil)\b/;

/** Suffix words that mark a product-line variant, not a different scent (EDP vs EDT vs Parfum). */
const CORE_DROP = new Set(['de', 'toilette', 'parfum', 'edt', 'edp', 'extrait', 'cologne', 'perfume', 'limited', 'edition', 'limitee', 'limitees']);

/**
 * Product-line key: brand + name tokens minus release year and concentration
 * words. "Sauvage Eau de Toilette" and "Sauvage Parfum" are the same scent line;
 * "Eau Sauvage" and "Dior Homme Intense" are NOT merged ("eau" survives unless
 * followed by "de", intensity modifiers are never dropped).
 */
function lineKey(brand: string, name: string): string {
  const toks = normalizeToken(name).split(' ');
  const out: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (/^\d{4}$/.test(t)) continue;
    if (t === 'eau') {
      if (toks[i + 1] === 'de') continue;
      out.push(t);
      continue;
    }
    if (CORE_DROP.has(t)) continue;
    out.push(t);
  }
  return `${normalizeToken(brand)}|${out.sort().join(' ')}`;
}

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
  return loadFromRecords(records);
}

export function loadFromRecords(records: Record<string, string>[]): Perfume[] {
  const seen = new Map<string, number>();
  const perfumes: Perfume[] = [];

  const countNotes = (p: Perfume) => p.notes.top.length + p.notes.middle.length + p.notes.base.length;

  for (const r of records) {
    const brand = cleanText(r['Brand']);
    const name = cleanText(r['Name']);
    const concentration = cleanText(r['Concentration']);
    if (!brand || !name) continue;

    // skip product variants that are not the perfume itself
    if (PRODUCT_DROP.test(normalizeToken(`${name} ${concentration ?? ''}`))) continue;

    const key = lineKey(brand, name);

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
      concentration,
      ratingValue: toNumber(r['Rating_Value']),
      ratingCount: toNumber(r['Rating_Count']) ?? 0,
      perfumers: cleanText(r['Perfumers']),
      url: r['URL'] ?? '',
      notes,
      accords,
    };

    // one row per scent line: keep the richest (most notes, then most accords, then most ratings)
    const existing = seen.get(key);
    if (existing === undefined) {
      seen.set(key, perfumes.length);
      perfume.index = perfumes.length;
      perfumes.push(perfume);
    } else {
      const cur = perfumes[existing]!;
      const richer =
        countNotes(perfume) > countNotes(cur) ||
        (countNotes(perfume) === countNotes(cur) &&
          (perfume.accords.length > cur.accords.length ||
            (perfume.accords.length === cur.accords.length && perfume.ratingCount > cur.ratingCount)));
      if (richer) {
        perfume.index = existing;
        perfumes[existing] = perfume;
      }
    }
  }
  return perfumes;
}