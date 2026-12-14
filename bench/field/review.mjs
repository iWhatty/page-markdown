// Run from the package root. Score the same decoded snapshots for every engine.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { Defuddle } from 'defuddle/node';
import { NodeHtmlMarkdown } from 'node-html-markdown';
import MarkdownIt from 'markdown-it';
import Turndown from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { Readability } from '@mozilla/readability';
import { pageToMarkdown, TURNDOWN_OPTIONS } from '../../src/index.js';
import { structure, compare } from './structure.mjs';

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
const renderer = new MarkdownIt({ html: false }).enable('table');
const segmenter = new Intl.Segmenter('und', { granularity: 'word' });
const documentOf = html => parseHTML(html).document;
const td = new Turndown({ ...TURNDOWN_OPTIONS }).use(gfm);
td.remove(['script', 'style', 'noscript', 'template']);
const nhm = new NodeHtmlMarkdown();
const engines = {
  'page-markdown': (html, url) => pageToMarkdown(documentOf(html), { url }).markdown,
  'page-markdown-static': (html, url) => pageToMarkdown(documentOf(html), { url, staticFallback: true }).markdown,
  Defuddle: async (html, url) => {
    const result = await Defuddle(documentOf(html), url, { markdown: true, useAsync: false });
    return result.content;
  },
  'Readability+GFM': (html, url) => {
    const doc = documentOf(html);
    Object.defineProperties(doc, { baseURI: { value: url }, documentURI: { value: url } });
    const article = new Readability(doc).parse();
    if (!article?.content) return td.turndown(documentOf(html).body.innerHTML);
    return (article.title ? '# ' + article.title + '\n\n' : '') + td.turndown(article.content);
  },
  'Turndown+GFM': html => td.turndown(documentOf(html).body.innerHTML),
  NodeHtmlMarkdown: html => nhm.translate(html),
};
const names = Object.keys(engines);
const blocks = 'p,div,li,td,th,h1,h2,h3,h4,h5,h6,br,section,pre,blockquote,dt,dd,tr,article';
function words(root) {
  for (const node of root.querySelectorAll(blocks)) node.after(' ');
  const text = root.textContent.normalize('NFKC').toLowerCase();
  return Array.from(segmenter.segment(text)).filter(x => x.isWordLike).map(x => x.segment);
}
function reference(html, selector, url) {
  const doc = documentOf(html);
  // The Discourse snapshot supplies the entire discussion in a noscript fallback.
  for (const el of doc.querySelectorAll('script,style,template,nav,.mw-editsection,.navbox')) el.remove();
  const roots = [...doc.querySelectorAll(selector)];
  assert.ok(roots.length && roots.every(a => !roots.some(b => a !== b && b.contains(a))), selector);
  const expected = structure(roots, url);
  const tokens = roots.flatMap(words);
  assert.ok(tokens.length > 30, selector);
  return { tokens, expected, url };
}
function score({ tokens: ref, expected, url }, markdown) {
  const body = documentOf('<html><body>' + renderer.render(markdown) + '</body></html>').body;
  const fidelity = compare(expected, structure([body], url));
  const tokens = words(body);
  const remaining = new Map();
  for (const word of ref) remaining.set(word, (remaining.get(word) || 0) + 1);
  let overlap = 0;
  for (const token of tokens) {
    const count = remaining.get(token);
    if (count) { remaining.set(token, count - 1); overlap++; }
  }
  return { fidelity, recall: overlap / ref.length, precision: overlap / Math.max(tokens.length, 1),
    f1: 2 * overlap / (tokens.length + ref.length), words: tokens.length,
    code: body.querySelectorAll('pre').length, tables: body.querySelectorAll('table').length };
}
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
