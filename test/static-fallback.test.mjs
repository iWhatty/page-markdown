import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { pageToMarkdown } from '../src/index.js';

function snapshot(other = '') {
  return parseHTML('<html><head></head><body>' + other + '<noscript><article><p>First reply</p>' +
    '<script>bad()</script><p class="skip">excluded</p></article>' +
    '<article><p>Last reply</p></article></noscript></body></html>').document;
}
const options = { staticFallback: true, sanitize: { extraStripSelectors: ['.skip'] } };

test('empty static document can opt in to a sanitized discussion without mutating the page', () => {
  const doc = snapshot();
  const before = doc.toString();
  assert.doesNotMatch(pageToMarkdown(doc).markdown, /reply/);
  const result = pageToMarkdown(doc, options);
  assert.match(result.markdown, /First reply[\s\S]+Last reply/);
  assert.doesNotMatch(result.markdown, /bad|excluded/);
  assert.match(result.warnings.join(' '), /noscript/);
  assert.equal(result.extraction.method, 'full_page');
  assert.equal(doc.toString(), before);
});
test('ordinary content, element scopes, explicit stripping and live pages never trigger recovery', () => {
  const doc = snapshot();
  assert.doesNotMatch(pageToMarkdown(snapshot('<p>Active</p>'), options).markdown, /reply/);
  assert.doesNotMatch(pageToMarkdown(doc.body, options).markdown, /reply/);
  assert.doesNotMatch(pageToMarkdown(doc, { ...options, sanitize: { stripNoscript: true } }).markdown, /reply/);
  const previous = globalThis.getComputedStyle;
  try {
    doc.defaultView.getComputedStyle = () => { throw Error('unexpected style read'); };
    assert.doesNotMatch(pageToMarkdown(doc, options).markdown, /reply/);
  } finally {
    if (previous === undefined) delete doc.defaultView.getComputedStyle;
    else doc.defaultView.getComputedStyle = previous;
  }
});
test('raw fallback text is never reparsed as HTML', () => {
  const doc = snapshot();
  doc.querySelector('noscript').textContent = '<p>Raw reply</p>';
  assert.doesNotMatch(pageToMarkdown(doc, options).markdown, /reply/);
});
