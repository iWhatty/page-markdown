import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { isAdvertisementElement, sanitizeToInertDocument } from 'page-markdown';

function page(markup) {
  return parseHTML('<html><head></head><body data-ad-unit="page">' + markup + '</body></html>').document;
}

test('attribute prefilter agrees with the full ad selector across ad and article markup', () => {
  const source = page(`
    <div class="news adsbygoogle"></div><aside class="advertisement"></aside>
    <span class="ad-label"></span><p class="no-ad-label"></p>
    <div data-ad-slot></div><div data-ad-unit="slot"></div><div data-ad-client></div>
    <aside aria-label="AdVeRtIsEmEnT"></aside><div aria-label="Advertisements"></div>
    <div aria-label="SPONSORED"></div><div aria-label="Sponsored research"></div>
    <iframe id="google_ads_iframe_x"></iframe><iframe src="https://doubleclick.net/x"></iframe>
    <iframe src="https://googlesyndication.com/y"></iframe><iframe src="/video"></iframe>
    <custom-placement-item></custom-placement-item><x-sponsor></x-sponsor><x-editor></x-editor>
    <svg><g class="advertisement"></g><g class="diagram"></g></svg>`);
  const elements = [...source.body.querySelectorAll('*')];
  elements.forEach((el, i) => el.id ||= 'n' + i);
  const ids = list => Array.from(list, el => el.id);
  const expected = elements.filter(el => !isAdvertisementElement(el));
  const capture = opts => sanitizeToInertDocument(source, opts).document.body.querySelectorAll('*');
  assert.deepEqual(ids(capture({})), ids(expected));
  assert.deepEqual(ids(capture({ stripAds: false })), ids(elements));
});

test('DOM type matching preserves mixed case, SVG content, optional tags and custom selectors', () => {
  const doc = page('<ScRiPt></ScRiPt><style></style><noscript></noscript><meta><link>' +
    '<div><span class="cut"></span><span class="keep"></span></div>' +
    '<svg><style></style><script></script><path></path></svg>');
  const selectors = ['script', 'style', 'noscript', 'meta', 'link', 'div > span.cut'];
  const expected = [...doc.body.querySelectorAll('*')].filter(el => !selectors.some(s => el.matches(s)));
  const tags = elements => Array.from(elements, e => [e.localName, e.namespaceURI, e.getAttribute('class')]);
  const capture = opts => sanitizeToInertDocument(doc, opts).document.body.querySelectorAll('*');
  assert.deepEqual(tags(capture({ extraStripSelectors: ['div > span.cut'] })), tags(expected));
  assert.deepEqual(tags(capture({})), tags([...doc.body.querySelectorAll('*')].filter(el =>
    !selectors.slice(0, 5).some(s => el.matches(s)))));
  assert.deepEqual(tags(capture({ stripScripts: false, stripStyles: false, stripNoscript: false,
    stripMeta: false, stripLinkTags: false })), tags(doc.body.querySelectorAll('*')));
});
