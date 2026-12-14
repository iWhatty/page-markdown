import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { extractContent, pageToMarkdown } from 'page-markdown';
import { pageToMarkdown as trialToMarkdown } from 'page-markdown/trial';

const article = () => parseHTML('<html><body><main><p>Field notes.</p></main></body></html>').document;

test('extractor diagnostics stay in the low-level API and out of shared captures', () => {
  const detail = 'local-path-marker\n\n# Unrelated text';
  const extract = () => { throw new Error(detail); };
  assert.equal(extractContent(article(), { extract }).fallbackReason, 'extractor_error: ' + detail);

  for (const [capture, diagnostics] of [[pageToMarkdown, 'off'], [trialToMarkdown, 'trial']]) {
    const result = capture(article(), { extract, diagnostics, includeFullPage: true });
    assert.equal(result.extraction.method, 'full_page');
    assert.equal(result.extraction.fallbackReason, 'extractor_error');
    assert.match(result.markdown, /Field notes\.[\s\S]*extractor_error/);
    assert.equal(result.fullPageMarkdown, 'Field notes.');
    assert.deepEqual(result.warnings, ['extraction fell back to the full page: extractor_error']);
    assert.doesNotMatch(JSON.stringify(result), /local-path-marker|Unrelated text/);
    assert.equal(result.stats.markdownChars, result.markdown.length);
  }
});

test('unprintable thrown values cannot interrupt extraction fallback', () => {
  let reads = 0;
  const opaque = {
    get message() { reads++; throw new Error('unavailable'); },
    toString() { reads++; throw new Error('unprintable'); },
  };
  for (const value of [opaque, Object.create(null), null, Symbol('invalid')]) {
    const extract = () => { throw value; };
    assert.equal(extractContent(article(), { extract }).fallbackReason, 'extractor_error');
    assert.match(pageToMarkdown(article(), { extract }).markdown, /Field notes\./);
  }
  assert.equal(reads, 0);
});

test('hidden-text cleanup also covers omitted tab labels in structured output', () => {
  const hidden = '\u{E0041}';
  const { document } = parseHTML(`<html><body><sp-tabs selected="overview">
    <sp-tab value="overview">Overview</sp-tab>
    <sp-tab value="other">Change${hidden}log</sp-tab>
    <sp-tab-panel value="overview">Visible notes.</sp-tab-panel>
    <sp-tab-panel value="other">${'<p>Archived entry.</p>'.repeat(600)}</sp-tab-panel>
  </sp-tabs></body></html>`);
  const original = pageToMarkdown(document, { extract: 'full' });
  assert.deepEqual(original.stats.standardization.omittedTabs, ['Change' + hidden + 'log']);
  const result = pageToMarkdown(document, { extract: 'full', removeHiddenText: true });
  assert.deepEqual(result.stats.standardization.omittedTabs, ['Changelog']);
  const omission = result.omissions.find(item => item.kind === 'inactive_tabs');
  assert.equal(omission.count, 1);
  assert.equal(omission.note, 'Other tabs not included: Changelog');
  assert.ok(result.markdown.includes(omission.note));
  assert.ok(!JSON.stringify(result).includes(hidden));
});
