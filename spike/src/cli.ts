// CLI: `pnpm similar "Perfume Name" [--brand X] [--top 10] [--weights a,n,f,d]`
//       `pnpm eval [--weights a,n,f,d]`

import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { loadPerfumes } from './load';
import { buildFeatures, type FeatureVector } from './features';
import { similarity, SIM_WEIGHTS, type SimilarityResult, type SimilarityWeights } from './similarity';
import { explain } from './explain';
import { resolveFragrance, type ResolveQuery } from './resolve';

const DATA_FILE = process.env.PARFUMO_CSV ?? 'data/raw/parfumo_data_clean.csv';

const GoldenSchema = z.object({
  pairs: z.array(
    z.object({
      a: z.object({ name: z.string(), brand: z.string().optional() }),
      b: z.object({ name: z.string(), brand: z.string().optional() }),
      label: z.enum(['very_similar', 'somewhat', 'not']),
    }),
  ),
});

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function parseWeights(raw: string | undefined): SimilarityWeights {
  if (!raw) return SIM_WEIGHTS;
  const parts = raw.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((x) => !Number.isFinite(x))) {
    console.error('--weights must be 4 comma-separated numbers: <accords>,<notes>,<family>,<dims>');
    process.exit(1);
  }
  const [accords, notes, family, dims] = parts as [number, number, number, number];
  return { accords, notes, family, dims };
}

let cache: ReturnType<typeof buildFeatures> | null = null;
function dataset() {
  if (!cache) {
    const perfumes = loadPerfumes(DATA_FILE);
    cache = buildFeatures(perfumes);
    console.error(`loaded ${perfumes.length} perfumes, ${cache.idf.size} distinct notes`);
  }
  return cache;
}

function describe(p: FeatureVector['perfume']): string {
  const conc = p.concentration ? ` · ${p.concentration}` : '';
  const year = p.releaseYear ? ` · ${p.releaseYear}` : '';
  return `${p.brand} — ${p.name}${conc}${year} (${p.ratingCount} ratings)`;
}

function rankNeighbors(av: FeatureVector, weightConfig: SimilarityWeights) {
  const { vectors } = dataset();
  const ranked: { v: FeatureVector; r: SimilarityResult }[] = [];
  for (let i = 0; i < vectors.length; i++) {
    if (i === av.perfume.index) continue;
    ranked.push({ v: vectors[i]!, r: similarity(av, vectors[i]!, weightConfig) });
  }
  ranked.sort((x, y) => y.r.score - x.r.score);
  return ranked;
}

function cmdSimilar(queries: ResolveQuery[], weightConfig: SimilarityWeights, top: number) {
  const { perfumes, idf } = dataset();
  if (queries.length === 0) {
    console.error('usage: pnpm similar "Perfume Name" [--brand "Brand"] [--top 10]');
    process.exit(1);
  }
  const q = queries[0]!;
  const matches = resolveFragrance(q, perfumes);
  if (matches.length === 0) {
    console.error(`no perfume matched "${q.name}" (brand: ${q.brand ?? 'any'})`);
    process.exit(1);
  }
  const anchor = matches[0]!.perfume;
  console.log(`matched: ${describe(anchor)}`);
  if (matches.length > 1) {
    console.log(
      `  also: ${matches
        .slice(1, 3)
        .map((m) => describe(m.perfume))
        .join('  |  ')}`,
    );
  }
  const av = dataset().vectors[anchor.index]!;
  const ranked = rankNeighbors(av, weightConfig);

  console.log(`\ntop ${top} neighbors (weights ${JSON.stringify(weightConfig)}):`);
  console.log('#  score  completeness  brand — name  [acc/nt/fam/dim]');
  for (const [rank, { v, r }] of ranked.slice(0, top).entries()) {
    console.log(
      `${rank + 1}. ${r.score.toFixed(3)}  comp=${v.completeness.toFixed(2)}  ${v.perfume.brand} — ${v.perfume.name} ` +
        `[${r.components.accords.toFixed(2)}/${r.components.notes.toFixed(2)}/${r.components.family.toFixed(2)}/${r.components.dims.toFixed(2)}]`,
    );
  }

  const first = ranked[0]!;
  const ex = explain(av, first.v, idf, weightConfig);
  console.log(`\nexplanation vs #1 (${first.v.perfume.name}):`);
  console.log(
    `  shared notes: ${ex.sharedNotes.map((n) => `${n.note} (${(100 * n.shareOfNotes).toFixed(0)}% of notes)`).join(', ') || 'none'}`,
  );
  console.log(`  only in ${anchor.name}: ${ex.notesOnlyInA.map((n) => n.note).join(', ') || '—'}`);
  console.log(`  only in ${first.v.perfume.name}: ${ex.notesOnlyInB.map((n) => n.note).join(', ') || '—'}`);
  console.log(`  shared accords: ${ex.sharedAccords.join(', ') || 'none'}`);
  if (ex.dimDelta) {
    console.log(
      `  dimension delta (neighbor − anchor): fresh/warm ${ex.dimDelta.freshWarm.toFixed(2)}, clean/sensual ${ex.dimDelta.cleanSensual.toFixed(2)}`,
    );
  }
  console.log(
    `  score shares: accords ${(100 * ex.componentShares.accords).toFixed(0)}% · notes ${(100 * ex.componentShares.notes).toFixed(0)}% · family ${(100 * ex.componentShares.family).toFixed(0)}% · dims ${(100 * ex.componentShares.dims).toFixed(0)}%`,
  );
}

function cmdEval(weightConfig: SimilarityWeights) {
  const { perfumes, vectors } = dataset();
  const parsed = GoldenSchema.parse(JSON.parse(readFileSync('golden.json', 'utf-8')));
  const pairs = parsed.pairs;

  interface Row {
    i: number;
    label: string;
    a: string;
    b: string;
    score: number;
    rank: number | null;
    hit: boolean;
    error?: string;
  }
  const rows: Row[] = [];

  for (const [i, p] of pairs.entries()) {
    const ma = resolveFragrance(p.a, perfumes, 3);
    const mb = resolveFragrance(p.b, perfumes, 3);
    if (ma.length === 0 || mb.length === 0) {
      rows.push({
        i: i + 1,
        label: p.label,
        a: JSON.stringify(p.a),
        b: JSON.stringify(p.b),
        score: NaN,
        rank: null,
        hit: false,
        error: 'unresolved',
      });
      continue;
    }
    const a = ma[0]!.perfume;
    // never resolve b to the same row as a
    const b = (mb.find((m) => m.perfume.index !== a.index) ?? mb[0]!).perfume;
    const av = vectors[a.index]!;
    const bv = vectors[b.index]!;
    const dataEmpty = Object.keys(av.notes).length === 0 && Object.keys(av.accords).length === 0;
    const simAB = similarity(av, bv, weightConfig).score;
    let better = 0;
    for (let j = 0; j < vectors.length; j++) {
      if (j === a.index) continue;
      const s = similarity(av, vectors[j]!, weightConfig).score;
      if (s > simAB) better++;
    }
    const rank = better + 1;
    rows.push({
      i: i + 1,
      label: p.label,
      a: a.name,
      b: b.name,
      score: simAB,
      // a no-data anchor makes the rank meaningless — exclude from stats
      rank: dataEmpty ? null : rank,
      hit: dataEmpty ? false : rank <= 10,
      ...(dataEmpty ? { error: '⚠ no-data anchor (no notes/accords) — rank meaningless; fix the data row, not the math' } : {}),
    });
  }

  console.log('#  label         score  rank  top10  a → b');
  for (const r of rows) {
    if (r.error) {
      console.log(`${r.i}.  ${r.label.padEnd(13)} ERROR ${r.error}: ${r.a} vs ${r.b}`);
    } else {
      console.log(
        `${r.i}.  ${r.label.padEnd(13)} ${r.score.toFixed(3)}  ${String(r.rank).padStart(4)}  ${r.hit ? 'YES' : 'no '}   ${r.a} → ${r.b}`,
      );
    }
  }

  const by = (label: string) => rows.filter((r) => r.label === label && r.rank !== null);
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const median = (xs: number[]) => {
    const s = [...xs].sort((x, y) => x - y);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };

  console.log('\n--- summary ---');
  for (const label of ['very_similar', 'somewhat', 'not'] as const) {
    const group = by(label);
    if (group.length === 0) continue;
    const ranks = group.map((r) => r.rank as number);
    const inTop10 = group.filter((r) => r.hit).length;
    console.log(
      `${label.padEnd(13)} n=${group.length}  top10=${inTop10}/${group.length} (${((100 * inTop10) / group.length).toFixed(0)}%)  ` +
        `mean rank=${mean(ranks).toFixed(1)}  median=${median(ranks).toFixed(1)}  worst=${Math.max(...ranks)}`,
    );
  }
  const very = by('very_similar');
  const not = by('not');
  if (very.length && not.length) {
    const vRanks = very.map((r) => r.rank as number);
    const nRanks = not.map((r) => r.rank as number);
    console.log(
      `\nmetric: ${((100 * very.filter((r) => r.hit).length) / very.length).toFixed(0)}% of very_similar pairs land in top-10 ` +
        `(target >= 70%)\nmetric: mean rank very_similar=${mean(vRanks).toFixed(1)} vs not=${mean(nRanks).toFixed(1)} (want a big gap)`,
    );
  }
  const unresolved = rows.filter((r) => r.error);
  if (unresolved.length) console.log(`\nWARNING: ${unresolved.length} unresolved pair(s) — fix their queries.`);
}

function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  const weightConfig = parseWeights(flag(args, '--weights'));
  const top = Number(flag(args, '--top') ?? '10');

  if (cmd === 'similar') {
    const name = args.slice(1).find((a) => !a.startsWith('--'));
    const brand = flag(args, '--brand');
    if (!name) {
      console.error('usage: pnpm similar "Perfume Name" [--brand "Brand"] [--top 10] [--weights a,n,f,d]');
      process.exit(1);
    }
    cmdSimilar([{ name, brand }], weightConfig, top);
  } else if (cmd === 'eval') {
    cmdEval(weightConfig);
  } else {
    console.error('unknown command. use: similar | eval');
    process.exit(1);
  }
}

main();