import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { pageToMarkdown } from 'page-markdown';

function capture(html) {
  const { document } = parseHTML('<html><body>' + html + '</body></html>');
  return pageToMarkdown(document, { extract: 'full', url: 'https://example.org/docs/' }).markdown;
}

test('a plan shared across columns still applies beside a carried row heading', () => {
  const md = capture(`<table>
    <tr><th>Region</th><th>Basic</th><th>Pro</th></tr>
    <tr><th rowspan="2">North</th><td>1 GB</td><td>2 GB</td></tr>
    <tr><td colspan="2"><strong>Offline</strong></td></tr>
    <tr><td colspan="3">Annual plans</td></tr>
  </table>`);
  assert.match(md, /^\| North \| \*\*Offline\*\* \| \*\*Offline\*\* \|$/m);
  assert.equal(md.split('Annual plans').length, 2);
});

test('a trailing carried cell also prevents treating the only new cell as a caption', () => {
  const md = capture(`<table>
    <tr><th>Basic</th><th>Pro</th><th>Region</th></tr>
    <tr><td>1 GB</td><td>2 GB</td><td rowspan="2">West</td></tr>
    <tr><td colspan="2">Offline</td></tr>
  </table>`);
  assert.match(md, /^\| Offline \| Offline \| West \|$/m);
});

test('a table caption retains its reference link and inline code above the grid', () => {
  const md = capture(`<table>
    <caption><a href="api">API reference</a> for <code>a|b</code></caption>
    <tr><th>Name</th><th>Type</th></tr>
    <tr><td>Count</td><td>Number</td></tr>
  </table>`);
  assert.equal(md, '[API reference](https://example.org/docs/api) for `a|b`\n\n| Name | Type |\n| --- | --- |\n| Count | Number |');
});

test('ARIA task items keep the label inside the checkbox, with inline formatting', () => {
  const md = capture(`<ul>
    <li><span role="checkbox" aria-checked="true">Install <code>node</code></span></li>
    <li><span role="checkbox" aria-checked="false">Read <a href="api">docs</a></span></li>
  </ul>`);
  assert.match(md, /^-\s+\[x\] Install `node`$/m);
  assert.match(md, /^-\s+\[ \] Read \[docs\]\(https:\/\/example\.org\/docs\/api\)$/m);
});
