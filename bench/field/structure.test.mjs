import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { structure, compare } from './structure.mjs';

function read(html) {
  return structure([parseHTML('<html><body>' + html + '</body></html>').document.body], 'https://example.org/docs/');
}
test('headings must match both order and level', () => {
  const a = read('<h2>A</h2><h2>B</h2><h3>C</h3>');
  const b = read('<h2>B</h2><h2>A</h2><h2>C</h2>');
  assert.deepEqual(compare(a, b).headings, { matched: 1, missing: 2, extra: 2 });
});
test('relative links resolve, changed targets and duplicated links count', () => {
  const a = read('<a href="x">a</a><a href="z">b</a>');
  const b = read('<a href="https://example.org/docs/x">a</a><a href="x">a</a><a href="y">b</a>');
  assert.deepEqual(compare(a, b).links, { matched: 1, missing: 1, extra: 2 });
});
test('preformatted blocks retain indentation with equivalent line endings', () => {
  const a = read('<pre>x\r\n y</pre>');
  assert.equal(compare(a, read('<pre>x\n y\n</pre>')).code.matched, 1);
  assert.equal(compare(a, read('<pre>x\ny</pre>')).code.missing, 1);
});
test('swapped values fail even when all words and headers survive', () => {
  const grid = (x,y) => read('<table><tr><th>Name</th><th>Cost</th></tr>' +
    '<tr><td>A</td><td>' + x + '</td></tr><tr><td>B</td><td>' + y + '</td></tr></table>');
  assert.deepEqual(compare(grid(1,2), grid(2,1)).cells, { matched: 2, missing: 2, extra: 2 });
  assert.equal(read('<table><tr><th colspan="2">X</th></tr></table>').unsupportedTables, 1);
});

test('a spanning title does not hide damaged data under real column headings', () => {
  const rows = '<tr><th>ID</th><th>Label</th></tr><tr><td>1</td><td>One</td></tr>';
  const input = read('<table><tr><th colspan="2">Title</th></tr>' + rows + '</table>');
  const output = read('<table>' + rows.replace('One', 'Two') + '</table>');
  assert.equal(input.unsupportedTables, 0);
  const split = read('<table>' + rows.replace('Label', 'Row<br>Label').replace('One', 'One<br>Two') + '</table>');
  const plain = read('<table>' + rows.replace('Label', 'Row Label').replace('One', 'One Two') + '</table>');
  assert.equal(compare(split, plain).cells.matched, 2);
  assert.deepEqual(compare(input, output).cells, { matched: 1, missing: 1, extra: 1 });
  assert.equal(read('<table><tr><th colspan="3">Title</th></tr>' + rows + '</table>').unsupportedTables, 1);
});
