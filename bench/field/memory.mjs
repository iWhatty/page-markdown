// Usage: node bench/field/memory.mjs <baseline src> <candidate src>
// Each child loads only one version and one snapshot. No live DOMs, results
// or captured strings are retained by the harness between passes.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const [base, candidate, page] = process.argv.slice(2);
const sha = text => createHash('sha256').update(text).digest('hex');
const mib = bytes => +(bytes / 1048576).toFixed(3);
if (page) {
  const { parseHTML } = await import('linkedom');
  const { pageToMarkdown } = await import(pathToFileURL(resolve(candidate, 'index.js')));
  const root = '.bench/pages/' + page;
  const html = readFileSync(root + '.html', 'utf8');
  const meta = JSON.parse(readFileSync(root + '.json', 'utf8'));
  assert.equal(sha(html), meta.htmlHash);
  function convert() {
    const result = pageToMarkdown(parseHTML(html).document, { url: meta.finalUrl });
    return { hash: sha(result.markdown), endHeap: mib(process.memoryUsage().heapUsed) };
  }
  async function collect() {
    await new Promise(r => setImmediate(r));
    global.gc();
    global.gc();
    return mib(process.memoryUsage().heapUsed);
  }
  const expected = convert().hash;
  await collect();
  assert.equal(convert().hash, expected);
  const warmHeap = await collect();
  const passes = [];
  for (let i = 0; i < 6; i++) {
    const { hash, endHeap } = convert();
    assert.equal(hash, expected);
    passes.push({ endHeap, collectedHeap: await collect() });
  }
  console.log(JSON.stringify({ hash: expected, warmHeap, passes,
    peakRss: mib(process.resourceUsage().maxRSS * 1024) }));
} else {
  assert.ok(base && candidate, 'Supply baseline and candidate source directories');
  const output = { node: process.version, pages: {} };
  for (const id of ['blog', 'python-collections', 'wiki-tea']) {
    const rows = output.pages[id] = { baseline: [], candidate: [] };
    for (let pass = 0; pass < 2; pass++) {
      const order = pass ? ['candidate', 'baseline'] : ['baseline', 'candidate'];
      for (const variant of order) {
        const src = variant === 'candidate' ? candidate : base;
        const job = spawnSync(process.execPath, ['--expose-gc', fileURLToPath(import.meta.url),
          '--worker', src, id], { encoding: 'utf8', timeout: 120000, windowsHide: true });
        assert.equal(job.status, 0, job.error?.message || job.stderr);
        const row = JSON.parse(job.stdout);
        rows[variant].push(row);
        assert.equal(row.hash, rows.baseline[0].hash);
        console.log(id, variant, row.peakRss, row.warmHeap, row.passes.at(-1).collectedHeap);
      }
    }
  }
  mkdirSync('.bench/field', {recursive:true});
  writeFileSync('.bench/field/memory.json', JSON.stringify(output, null, 2) + '\n');
}
