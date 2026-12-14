// Shared, offline adapters and scoring. Reference markup never enters a converter.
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

const renderer = new MarkdownIt({ html: false }).enable('table');
const segmenter = new Intl.Segmenter('und', { granularity: 'word' });
const documentOf = html => parseHTML(html).document;
const td = new Turndown({ ...TURNDOWN_OPTIONS }).use(gfm);
td.remove(['script', 'style', 'noscript', 'template']);
const nhm = new NodeHtmlMarkdown();
export const engines = {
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
const blocks = 'p,div,li,td,th,h1,h2,h3,h4,h5,h6,br,section,pre,blockquote,dt,dd,tr,article';
function words(root) {
  for (const node of root.querySelectorAll(blocks)) node.after(' ');
  const text = root.textContent.normalize('NFKC').toLowerCase();
  return Array.from(segmenter.segment(text)).filter(x => x.isWordLike).map(x => x.segment);
}
export function reference(html, selector, url, { exclude, keepNav = false } = {}) {
  const doc = documentOf(html);
  // The Discourse snapshot supplies the entire discussion in a noscript fallback.
  for (const el of doc.querySelectorAll('script,style,template,.mw-editsection,.navbox')) el.remove();
  if (!keepNav) for (const el of doc.querySelectorAll('nav')) el.remove();
  if (exclude) for (const el of doc.querySelectorAll(exclude)) el.remove();
  const roots = [...doc.querySelectorAll(selector)];
  assert.ok(roots.length && roots.every(a => !roots.some(b => a !== b && b.contains(a))), selector);
  const expected = structure(roots, url);
  const tokens = roots.flatMap(words);
  assert.ok(tokens.length > 30, selector);
  return { tokens, expected, url };
}
export function score({ tokens: ref, expected, url }, markdown, anchors = []) {
  const body = documentOf('<html><body>' + renderer.render(markdown) + '</body></html>').body;
  const fidelity = compare(expected, structure([body], url));
  const normalize = s => s.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const text = anchors.length ? normalize(body.textContent) : '';
  const hits = anchors.map(a => text.includes(normalize(a)));
  const tokens = words(body);
  const remaining = new Map();
  for (const word of ref) remaining.set(word, (remaining.get(word) || 0) + 1);
  let overlap = 0;
  for (const token of tokens) {
    const count = remaining.get(token);
    if (count) { remaining.set(token, count - 1); overlap++; }
  }
  return { ...(anchors.length ? { hits } : {}), fidelity, recall: overlap / ref.length, precision: overlap / Math.max(tokens.length, 1),
    f1: 2 * overlap / (tokens.length + ref.length), words: tokens.length,
    code: body.querySelectorAll('pre').length, tables: body.querySelectorAll('table').length };
}
