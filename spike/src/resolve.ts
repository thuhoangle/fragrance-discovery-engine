// Fuzzy name resolution for the CLI and the golden set.
// Deterministic, transparent: prints what it matched. All query tokens must be
// present in the name (or brand, for brand tokens); among candidates we prefer
// fewer extra name tokens, a proper concentration, and more ratings.

import { normalizeToken } from './normalize';
import type { Perfume } from './load';

export interface ResolveQuery {
  name: string;
  brand?: string;
}

const CONC_BONUS: Record<string, number> = {
  'eau de toilette': 0.15,
  'eau de parfum': 0.12,
  parfum: 0.1,
  extrait: 0.1,
  perfume: 0.08,
  'eau de cologne': 0.05,
  cologne: 0.03,
};

/** Suffix words Parfumo appends to every name ("… 2009 Eau de Parfum") — not real name length. */
const CONC_WORDS = new Set(['eau', 'de', 'parfum', 'toilette', 'cologne', 'extrait', 'edt', 'edp']);

export function resolveFragrance(
  query: ResolveQuery,
  perfumes: Perfume[],
  top = 5,
): { perfume: Perfume; score: number }[] {
  const qtokArr = normalizeToken(query.name).split(' ').filter(Boolean);
  // concentration words and years are soft metadata, not identity: requiring
  // them means "Bleu de Chanel Eau de Parfum" can't match a line whose richest
  // row happens to be an EDT, and "Alien 2005" can't match "Alien Eau de Parfum".
  const required = qtokArr.filter((t) => !CONC_WORDS.has(t) && !/^\d{4}$/.test(t));
  const qtoks = new Set(required);
  const brandToks = query.brand ? new Set(normalizeToken(query.brand).split(' ')) : undefined;

  const out: { perfume: Perfume; score: number }[] = [];
  for (const p of perfumes) {
    const nameToks = normalizeToken(p.name).split(' ').filter(Boolean);
    const nt = new Set(nameToks);
    const bt = new Set(normalizeToken(p.brand).split(' '));

    let ok = true;
    for (const t of qtoks) {
      if (!nt.has(t) && !bt.has(t)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (brandToks) {
      for (const t of brandToks) {
        if (!bt.has(t)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }

    let nameHits = 0;
    let brandHits = 0;
    for (const t of qtoks) {
      if (nt.has(t)) nameHits++;
      else if (bt.has(t)) brandHits++;
    }
    // count REAL extra name tokens: Parfumo suffixes (brand, year, concentration
    // words) are structure, not name length — ignoring them keeps "La Vie Est
    // Belle L'Eau de Parfum" on par with a short flanker name.
    let extra = 0;
    for (const t of nameToks) {
      if (!qtoks.has(t) && !bt.has(t) && !CONC_WORDS.has(t) && !/^\d{4}$/.test(t)) extra++;
    }
    // prefer names that start with the query's first token ("Sauvage 2015…" over "Eau Sauvage…")
    const firstPos = nameToks.indexOf(qtokArr[0]!);
    const posPenalty = firstPos < 0 ? 0.5 : 0.02 * firstPos;
    const conc = p.concentration ? (CONC_BONUS[normalizeToken(p.concentration)] ?? 0) : 0;
    // rating is a tie-break only — an exact name match must beat a more-rated flanker
    let score = nameHits + 0.01 * brandHits - 0.02 * extra - posPenalty + conc + 0.0005 * Math.log1p(p.ratingCount);
    // exact name wins ties ("Aventus" over "Aventus Cologne", which ties after
    // concentration words are excluded from extra)
    if (nameToks.join(' ') === qtokArr.join(' ')) score += 0.5;
    out.push({ perfume: p, score });
  }
  out.sort((x, y) => y.score - x.score);
  return out.slice(0, top);
}