import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { applyMode, createTurndown, htmlToMarkdown, pageToMarkdown } from 'page-markdown';

function capture(html, mode) {
  const { document } = parseHTML('<html><body>' + html + '</body></html>');
  return pageToMarkdown(document, { extract: 'full', mode, url: 'https://example.org/' }).markdown;
}

test('adding a rule to one converter cannot alter other consumers', () => {
  const html = '<p>original</p>';
  const local = createTurndown();
  local.addRule('custom', { filter: 'p', replacement: () => 'changed' });
  assert.equal(local.turndown(html), 'changed');
  assert.equal(createTurndown().turndown(html), 'original');
  assert.equal(htmlToMarkdown(html), 'original');
  assert.equal(capture(html, 'full'), 'original');
});

for (const mode of ['no_links', 'text_only']) {
  test(mode + ' handles parentheses and quotes in real link destinations and titles', () => {
    const html = '<a href="/wiki/Foo_(a_(b))">math</a> and <a href="/book" title="A &quot;title&quot;">docs</a>';
    assert.equal(capture(html, mode), 'math and docs');
  });

  test(mode + ' preserves literal Markdown in multi-backtick code, including inside labels', () => {
    const code = '<code>abc ` [link](foo) **bold**</code>';
    const literal = '``abc ` [link](foo) **bold**``';
    assert.equal(capture(code + ' and <a href="/foo">x</a>', mode), literal + ' and x');
    assert.equal(capture('<a href="/help">See ' + code + '</a>', mode), 'See ' + literal);
    assert.equal(applyMode('\\` [real](url) `[code](url)`', mode), '\\` real `[code](url)`');
  });
}
