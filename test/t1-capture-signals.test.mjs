import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { pageToMarkdown } from 'page-markdown';
import { pageToMarkdown as trialCapture } from 'page-markdown/trial';

// Diagnostics must observe the same decision a caller gets from the main entry.
function capture(body, options = {}, setup = () => {}) {
  const { document } = parseHTML('<html><head></head><body>' + body + '</body></html>');
  setup(document);
  const config = { includeFullPage: true, ...options };
  const main = pageToMarkdown(document, config);
  const { diagnostics, ...observed } = trialCapture(document, { ...config, diagnostics: 'trial' });
  assert.deepEqual(observed, main);
  return { ...main, diagnostics };
}

test('a fallback notice can be the only Markdown until alternate content is requested', () => {
  const body = '<noscript><p>Alternate reply</p></noscript>';
  const skipped = capture(body);
  assert.equal(skipped.extraction.fallbackReason, 'extractor_found_nothing');
  assert.match(skipped.markdown, /extractor_found_nothing/);
  assert.doesNotMatch(skipped.markdown, /Alternate reply/);
  assert.equal(skipped.fullPageMarkdown, '');
  assert.equal(skipped.extraction.emptyOutput, true);
  assert.equal(skipped.extraction.staticFallbackUsed, undefined);
  assert.equal(skipped.diagnostics.blocks[0].membership, 'removed');

  const recovered = capture(body, { staticFallback: true });
  assert.match(recovered.markdown, /Alternate reply/);
  assert.match(recovered.warnings.join(' '), /noscript/);
  assert.equal(recovered.extraction.staticFallbackUsed, true);
  assert.equal(recovered.extraction.emptyOutput, undefined);
  assert.equal(recovered.diagnostics.blocks[0].membership, 'retained');
  const active = capture('<p>Live reply</p>' + body, { staticFallback: true, extract: 'full' });
  assert.equal(active.markdown, 'Live reply');
  assert.equal(active.extraction.staticFallbackUsed, undefined);
  assert.equal(active.extraction.emptyOutput, undefined);
  assert.doesNotMatch(active.warnings.join(' '), /noscript/);
});

test('trial membership describes extraction HTML even when conversion drops every word', () => {
  const result = capture('<iframe>Alternate</iframe>', { extract: 'full' });
  assert.equal(result.stats.pageTextChars, 'Alternate'.length);
  assert.equal(result.diagnostics.blocks[0].membership, 'retained');
  assert.equal(result.markdown, '');
  assert.equal(result.fullPageMarkdown, '');
  assert.equal(result.stats.markdownChars, 0);
  assert.equal(result.extraction.emptyOutput, true);
});

test('recovery and empty output can coincide after hidden-text cleanup', () => {
  const result = capture('<noscript><p>\u{E0041}</p></noscript>', {
    staticFallback: true, removeHiddenText: true,
  });
  assert.equal(result.extraction.staticFallbackUsed, true);
  assert.equal(result.extraction.emptyOutput, true);
  assert.equal(result.markdown, '');
  assert.equal(result.omissions.find(item => item.kind === 'hidden_tag')?.count, 1);
});

test('empty output describes the primary Markdown independently of the full page', () => {
  const result = capture('<p>Original</p>', {
    extract: () => ({ method: 'custom', html: '<iframe>Frame</iframe>' }), minExtractChars: 0,
  });
  assert.equal(result.extraction.emptyOutput, true);
  assert.equal(result.markdown, '');
  assert.equal(result.fullPageMarkdown, 'Original');
});

test('a complete trial census can still describe a partial shadow capture', () => {
  const result = capture('<p>Outside</p><x-host></x-host>', {
    extract: 'full', sanitize: { shadowNodeLimit: 1 },
  }, doc => {
    doc.querySelector('x-host').attachShadow({ mode: 'open' }).innerHTML = '<p>Inside</p>';
  });
  assert.equal(result.diagnostics.populations.blocks.status, 'complete');
  assert.deepEqual(result.diagnostics.blocks.map(block => block.membership), ['retained', 'removed']);
  assert.equal(result.omissions.find(item => item.kind === 'shadow_content')?.count, 1);
  assert.match(result.warnings.join(' '), /shadow/i);
  assert.match(result.markdown, /shadow content omitted/i);
  for (const text of [result.markdown, result.fullPageMarkdown]) {
    assert.match(text, /Outside/);
    assert.doesNotMatch(text, /Inside/);
  }
});

test('static and disabled checks never imply that computed styles were inspected', () => {
  const body = '<p>Visible</p><p hidden>Deferred answer</p>';
  for (const detectConcealedText of [false, true]) {
    const result = capture(body, { extract: 'full', detectConcealedText, removeHiddenText: true });
    assert.equal(result.concealmentCheck, detectConcealedText ? 'static-only' : 'disabled');
    assert.equal(result.diagnostics.computedStyleCoverage, detectConcealedText ? 'static-only' : 'not-checked');
    assert.equal(result.diagnostics.populations.lifted.status, 'not-checked');
    assert.match(result.markdown, /Visible/);
  }
});

test('a custom extractor cannot establish provenance from identical repeated text', () => {
  const result = capture('<p>Same</p><p>Same</p>', {
    extract: () => ({ method: 'custom', html: '<p>Same</p>' }), minExtractChars: 0,
  });
  assert.equal(result.markdown, 'Same');
  assert.equal(result.diagnostics.status, 'incomplete');
  assert.equal(result.diagnostics.provenance, 'unmatched');
  assert.deepEqual(result.diagnostics.blocks.map(block => block.membership), ['unmatched', 'unmatched']);
});
