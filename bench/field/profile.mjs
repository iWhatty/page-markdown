// Node 24. Run from the package root with --expose-gc, on an idle machine.
// Instrument pipeline call sites in memory only. Verify the output against
// the ordinary entry before accepting any stage measurements.
import { registerHooks } from 'node:module';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cpus } from 'node:os';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';

assert.ok(global.gc, 'Run node --expose-gc bench/field/profile.mjs');
const root = pathToFileURL(resolve(process.argv[2] || 'src') + '/');
const { pageToMarkdown } = await import(new URL('index.js', root));
const pipeline = new URL('pipeline.js?profile', root);
const stages = { sanitizeToInertDocument: 'clone', standardizeDocument: 'standardize',
  extractForCapture: 'extract', toMarkdown: 'render' };
const hook = registerHooks({
  load(url, context, next) {
    const result = next(url, context);
    if (url !== pipeline.href) return result;
    let source = Buffer.from(result.source).toString();
    for (const [fn, stage] of Object.entries(stages)) {
      const pattern = new RegExp('= ' + fn + '\\(([^;]*)\\);', 'g');
      assert.match(source, pattern);
      source = source.replace(pattern, '= measure("' + stage + '", () => ' + fn + '($1));');
    }
    return { ...result, source: source + '\nexport let measure; export function observe(fn) { measure = fn; }' };
  }
});
const { runPipeline, observe } = await import(pipeline);
hook.deregister();
const hash = text => createHash('sha256').update(text).digest('hex');
const output = { node: process.version, cpu: cpus()[0].model, pages: {} };
const read = path => readFileSync(path, 'utf8');
const median = values => values.sort((a,b) => a-b)[values.length >> 1];
for (const id of ['blog', 'python-collections', 'wiki-tea']) {
  const base = '.bench/pages/' + id;
  const html = read(base + '.html');
  const meta = JSON.parse(read(base + '.json'));
  assert.equal(hash(html), meta.htmlHash);
  const options = { url: meta.finalUrl };
  const expected = hash(pageToMarkdown(parseHTML(html).document, options).markdown);
  const samples = [];
  for (let i = -1; i < 7; i++) {
    global.gc();
    const row = {};
    function measure(name, fn) {
      const start = performance.now();
      const value = fn();
      row[name] = (row[name] || 0) + performance.now() - start;
      return value;
    }
    observe(measure);
    const before = process.memoryUsage().heapUsed;
    const start = performance.now();
    const doc = measure('parse', () => parseHTML(html).document);
    const capture = runPipeline(doc, options);
    row.total = performance.now() - start;
    row.heapDeltaMiB = (process.memoryUsage().heapUsed - before) / 1048576;
    assert.equal(hash(capture.markdown), expected);
    if (i >= 0) samples.push(row);
  }
  const medians = Object.fromEntries(Object.keys(samples[0]).map(k =>
    [k, +median(samples.map(row => row[k])).toFixed(2)]));
  output.pages[id] = { input: meta.htmlHash, markdown: expected, medians, samples };
  console.log(id, medians);
}
mkdirSync('.bench/field', {recursive: true});
writeFileSync('.bench/field/profile.json', JSON.stringify(output, null, 2) + '\n');
