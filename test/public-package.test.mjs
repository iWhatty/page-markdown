import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { pageToMarkdown } from 'page-markdown';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const readme = read('README.md');

test('public package copy uses the organization name and keeps personal contact details out', () => {
  assert.equal(JSON.parse(read('package.json')).author, 'WATT3D');
  for (const file of ['README.md', 'CHANGELOG.md', 'docs/reference.md']) {
    assert.doesNotMatch(read(file), /mailto:|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i, file);
  }
});

test('the Node quickstart resolves relative links exactly as documented', () => {
  const { document } = parseHTML(
    '<html><body><h1>Field notes</h1><p>Read the <a href="/guide">guide</a>.</p></body></html>'
  );
  const { markdown } = pageToMarkdown(document, { url: 'https://example.org/notes', extract: 'full' });
  const example = readme.match(/^```markdown\r?\n([\s\S]+?)\r?\n```/m);
  assert.ok(example, 'README contains example Markdown output');
  assert.equal(markdown, example[1].replaceAll('\r\n', '\n'));
});
