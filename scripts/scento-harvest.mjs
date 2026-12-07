#!/usr/bin/env node
/**
 * Scento harvest (M1 · data-first)
 * --------------------------------
 * Pulls a curated, family-balanced perfume dataset from the free Scento Perfume API
 * (https://www.scento.com/api/perfume/v1 — no key, read-only, open CORS) and writes a
 * normalized JSONL under data/scento/.
 *
 * Source of truth for attribution: each record keeps its `scento_page` link and the
 * cite line "Scento Perfume API, scento.com" per Scento's developer FAQ.
 *
 * Shape handling: harvests BOTH pyramid based perfumes (detail.pyramid = {top,heart,base})
 * and flat ones (detail.notes = string[]); normalized output always exposes `.notes` merged
 * from whichever the source provides.
 *
 * Usage: node scripts/scento-harvest.mjs
 */

const BASE = 'https://www.scento.com/api/perfume/v1';
const OUT_DIR = 'data/scento';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJSON(path, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(BASE + path, { headers: { accept: 'application/json' } });
      const text = await res.text();
      const body = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
      return body;
    } catch (e) {
      if (i === tries) throw e;
      await sleep(300 * i);
    }
  }
}

/** Run fn over items with bounded concurrency, preserving order, skipping errors. */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      try { out[i] = await fn(items[i]); } catch (e) { console.error(`  skip ${font(items[i]?.slug || items[i])}: ${e.message}`); }
    }
  });
  await Promise.all(workers);
  return out.filter(Boolean);
}

const slugOf = (url) => {
  const m = /\/perfumes\/([a-z0-9-]+)/i.exec(url || '');
  return m ? m[1] : null;
};

function normalize(slug, d) {
  const pyr = d?.pyramid;
  const flat = d?.notes ?? [];
  const notes = pyr ? [...(pyr.top || []), ...(pyr.heart || []), ...(pyr.base || [])] : flat;
  return {
    slug,
    name: d?.name ?? slug,
    house: d?.house ?? null,
    year: d?.year ?? null,
    perfumer: d?.perfumer ?? null,
    concentration: d?.concentration ?? null,
    family: d?.family ?? null,
    subfamily: d?.subfamily ?? null,
    pyramid: pyr ?? null,
    notes,
    character: d?.character ?? null,
    character_words: d?.character_words ?? [],
    wears: d?.wears ?? null,
    signature_materials: d?.signature_materials ?? [],
    scento_page: null, // filled from exemplars
    cite: 'Scento Perfume API, scento.com',
  };
}

const main = async () => {
  const familiesRes = await fetchJSON('/families');
  const families = familiesRes.detail.tree || [];
  console.log(`families: ${families.length}`);

  // 1) collect exemplar perfume slugs per family (family-balanced curated seed)
  const exemplars = [];
  for (const f of families) {
    const fm = await fetchJSON(`/families/${f.id}`);
    for (const ex of fm?.detail?.exemplars || []) {
      const slug = slugOf(ex?.page);
      if (slug) exemplars.push({ slug, family: f.id, house: ex?.house, name: ex?.name });
    }
  }
  const seen = new Set();
  const uniq = exemplars.filter((e) => !seen.has(e.slug) && seen.add(e.slug));
  console.log(`exemplar perfumes (unique, perfumes/ urls only): ${uniq.length}`);

  // 2) fetch each perfume detail + neighbours (neighbours = free validation set for our engine)
  const rows = await mapLimit(uniq, 6, async (e) => {
    const d = (await fetchJSON(`/perfumes/${e.slug}`)).detail || {};
    const nb = (await fetchJSON(`/perfumes/${e.slug}/neighbours`).catch(() => null))?.detail
      ?.neighbours?.slice(0, 10) || [];
    const rec = normalize(e.slug, d);
    rec.scento_page = `https://www.scento.com/perfumes/${e.slug}`;
    rec.anchor_family = e.family;
    rec.neighbours = nb.map((n) => ({ slug: slugOf(n?.page), name: n?.name, house: n?.house, shared: n?.shared || [] }));
    return rec;
  });

  // 3) write output
  const { mkdir, writeFile } = await import('node:fs/promises');
  await mkdir(OUT_DIR, { recursive: true });
  const outFile = `${OUT_DIR}/seed.jsonl`;
  await writeFile(outFile, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

  // 4) coverage report
  const withPyramid = rows.filter((r) => r.pyramid).length;
  const withFlat = rows.filter((r) => !r.pyramid && r.notes.length).length;
  const noPyrNoNotes = rows.filter((r) => !r.pyramid && !r.notes.length).length;
  const withConc = rows.filter((r) => r.concentration).length;
  const withYear = rows.filter((r) => r.year).length;
  const withPerfumer = rows.filter((r) => r.perfumer).length;
  const withChar = rows.filter((r) => r.character).length;
  const withNeigh = rows.filter((r) => r.neighbours.length).length;
  const famCount = {};
  rows.forEach((r) => { famCount[r.family] = (famCount[r.family] || 0) + 1; });

  console.log(`\nharvested: ${rows.length} perfumes -> ${outFile}`);
  console.log(`pyramid: ${withPyramid} | flat-notes: ${withFlat} | neither: ${noPyrNoNotes}`);
  console.log(`coverage: concentration ${withConc} · year ${withYear} · perfumer ${withPerfumer} · character ${withChar} · neighbours ${withNeigh}`);
  console.log(`per-family:`);
  for (const [f, n] of Object.entries(famCount)) console.log(`  ${f}: ${n}`);
};

main().catch((e) => { console.error('FATAL:', e); process.exit(1); });
