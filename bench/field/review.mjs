// Run from the package root. Score the same decoded snapshots for every engine.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { engines, reference, score } from './scoring.mjs';

const selectors = {
  'mdn-map': 'main h1, main .layout__body > section',
  'es-mdn': 'main h1, main .layout__body > section',
  'python-collections': '.body > section',
  'rust-ownership': 'main',
  'wiki-tea': '#mw-content-text > .mw-parser-output',
  book: '.product_main, .product_page > p, .product_page > table',
  'forum-python': '.crawler-post .post',
  policy: 'main .gem-c-govspeak',
  blog: 'body',
  science: 'h1.title, .authors, blockquote.abstract',
  manual: '#DATATYPE-NUMERIC',
};
const read = path => readFileSync(path, 'utf8');
const sha = text => createHash('sha256').update(text).digest('hex');
const names = Object.keys(engines);
const timed = process.argv.includes('--timed');
const pages = [];
// A local manifest may contain reserved pages. Only development rows are
// eligible here, and their hashes come from the frozen manifest.
const index = process.argv.indexOf('--development');
const custom = index >= 0;
const cases = custom
  ? JSON.parse(read(process.argv[index + 1])).filter(row => row.split === 'development')
  : Object.entries(selectors).map(([id, selector]) => ({ id, selector }));
assert.ok(cases.length && new Set(cases.map(row => row.id)).size === cases.length);
const directory = custom ? '.bench/development' : '.bench/field';
mkdirSync(directory, { recursive: true });
for (const row of cases) {
  const { id: name, selector } = row;
  assert.match(name, /^[a-z0-9-]+$/);
  assert.ok(selector);
  const base = join(custom ? process.argv[index + 2] : '.bench/pages', name);
  const html = read(base + '.html');
  const meta = custom ? { ...row, htmlHash: row.hash } : JSON.parse(read(base + '.json'));
  assert.equal(sha(html), meta.htmlHash, name);
  const ref = reference(html, selector, meta.finalUrl);
  const results = {};
  // Rotate the starting engine across pages, then across measured passes.
  for (let run = 0; run < (timed ? 4 : 1); run++) {
    for (let i = 0; i < names.length; i++) {
      const key = names[(pages.length + run + i) % names.length];
      const start = performance.now();
      const md = await engines[key](html, meta.finalUrl);
      const ms = performance.now() - start;
      assert.equal(typeof md, 'string', name + ' ' + key);
      if (!run) {
        results[key] = { ...score(ref, md), times: [], hash: sha(md) };
        writeFileSync(directory + '/' + name + '-' + key + '.md', md);
      } else {
        assert.equal(sha(md), results[key].hash, name + ' ' + key + ' changed across runs');
        results[key].times.push(ms);
      }
    }
  }
  pages.push({ name, meta, referenceWords: ref.tokens.length, results });
  console.log(name, names.map(k => Math.round(100 * results[k].f1)).join(' '));
}
const mean = ns => ns.reduce((a,b) => a + b, 0) / ns.length;
const median = ns => [...ns].sort((a,b) => a - b)[Math.floor(ns.length / 2)];
const summary = names.map(engine => {
  const rows = pages.map(p => p.results[engine]);
  const metrics = Object.fromEntries(['recall','precision','f1'].map(m => [m, +(100 * mean(rows.map(r => r[m]))).toFixed(1)]));
  return { engine, ...metrics, ...(timed ? { medianMs: +median(rows.map(r => median(r.times))).toFixed(1) } : {}) };
});
console.table(summary);
writeFileSync(directory + (timed ? '/timed.json' : '/scores.json'), JSON.stringify({ node: process.version, summary, pages }, null, 2) + '\n');
