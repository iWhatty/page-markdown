import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('README identifies the browser dependencies and the size report', () => {
  const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const readme = read('README.md').split('## Browser size')[1].split('## License')[0];
  const pkg = JSON.parse(read('package.json'));
  assert.ok(readme.includes('npm run size'));
  assert.equal(pkg.scripts.size, 'node bench/size.mjs');
  for (const name of Object.keys(pkg.dependencies)) {
    const label = name === '@mozilla/readability' ? 'Mozilla Readability' : name;
    assert.ok(readme.toLowerCase().includes(label.toLowerCase()), label);
  }
  assert.match(readme, /[\d.]+ KB minified, [\d.]+ KB gzip/);
});
