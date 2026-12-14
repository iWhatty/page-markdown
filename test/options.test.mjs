import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { pageToMarkdown } from 'page-markdown';
import { pageToMarkdown as trialToMarkdown } from 'page-markdown/trial';

for (const convert of [pageToMarkdown, trialToMarkdown]) {
  const entry = convert === pageToMarkdown ? 'main' : 'trial';

  test(entry + ' rejects invalid conversion settings before reading the DOM', () => {
    const input = { get nodeType() { assert.fail('read DOM before validating options'); } };
    for (const [options, message] of [
      [null, /options must be an object/],
      [[], /options must be an object/],
      ['full', /options must be an object/],
      [{ mode: 'text-only' }, /options\.mode.*text_only/],
      [{ extract: 'article' }, /options\.extract.*readable.*function/],
      [{ diagnostics: true }, /options\.diagnostics.*off.*trial/],
      [{ includeFullPage: 'false' }, /options\.includeFullPage.*true or false/],
      [{ detectConcealedText: 1 }, /options\.detectConcealedText.*true or false/],
      [{ removeHiddenText: 'false' }, /options\.removeHiddenText.*true or false/],
      [{ sanitize: false }, /options\.sanitize must be an object/],
      [{ sanitize: { extraStripSelectors: '.banner' } }, /extraStripSelectors.*array of strings/],
      [{ sanitize: { extraStripSelectors: ['.banner', null] } }, /extraStripSelectors\[1\].*string/],
      [{ readability: true }, /options\.readability must be an object/],
    ]) {
      assert.throws(() => convert(input, options), { name: 'TypeError', message });
    }
    for (const minExtractShare of [-0.01, 40, NaN, Infinity, '0.4']) {
      assert.throws(() => convert(input, { minExtractShare }),
        { name: 'RangeError', message: /options\.minExtractShare.*0 and 1/ });
    }
    for (const minExtractChars of [-1, NaN, Infinity, '100']) {
      assert.throws(() => convert(input, { minExtractChars }),
        { name: 'RangeError', message: /options\.minExtractChars.*finite number/ });
    }
  });

  test(entry + ' accepts zero thresholds, explicit defaults and frozen configuration', () => {
    const { document } = parseHTML('<html><body><p>Kept</p><p class="banner">Ad</p></body></html>');
    const options = Object.freeze({
      mode: undefined, diagnostics: 'off', minExtractChars: 0, minExtractShare: 0,
      extract: copy => ({ html: copy.body.innerHTML, method: 'custom' }),
      sanitize: Object.freeze({ extraStripSelectors: Object.freeze(['.banner']) }),
    });
    const result = convert(document, options);
    assert.equal(result.markdown, 'Kept');
    assert.equal(result.extraction.method, 'custom');
    assert.equal(result.stats.mode, 'full');
    assert.equal(convert(document, { ...options, minExtractShare: 1 }).markdown, 'Kept');
  });
}
