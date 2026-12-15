# page-markdown

[![npm](https://badgen.net/npm/v/page-markdown)](https://www.npmjs.com/package/page-markdown)
[![downloads](https://badgen.net/npm/dm/page-markdown)](https://www.npmjs.com/package/page-markdown)
[![bundle size](https://deno.bundlejs.com/?q=page-markdown&badge)](https://bundlejs.com/?q=page-markdown)
[![license: source-available](https://badgen.net/static/license/source-available/blue)](https://github.com/iWhatty/page-markdown/blob/main/LICENSE)
[![stars](https://badgen.net/github/stars/iWhatty/page-markdown)](https://github.com/iWhatty/page-markdown)
[![types](https://badgen.net/npm/types/page-markdown)](https://www.npmjs.com/package/page-markdown)

Convert a browser document or a single element to Markdown. Keep headings, links,
code blocks and tables, and get the page title, author and source URL alongside
the text. The converter works on a copy of the DOM.

## Install

```sh
npm install page-markdown
```

Use an ES module in a browser project or Node.js 20+. TypeScript declarations
are included.

## In a browser

```js
import { pageToMarkdown } from "page-markdown";

const { markdown, metadata, extraction, warnings } = pageToMarkdown(document);
console.log(metadata.title, extraction.method);
console.log(markdown);
if (warnings.length) console.warn(warnings);
```

Call this after the content you need has rendered. By default, the converter
looks for the article. If it finds too little, it can fall back to the main
content or the full page. Check `extraction.method` to see which view you got.

## In Node.js

Supply a DOM. This example uses `npm install linkedom`. Save it as
`notes.mjs` and run `node notes.mjs`.

```js
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";

const { document } = parseHTML(
  '<html><body><h1>Field notes</h1><p>Read the <a href="/guide">guide</a>.</p></body></html>'
);

const { markdown } = pageToMarkdown(document, {
  url: "https://example.org/notes",
  extract: "full"
});
console.log(markdown);
```

The page URL gives relative links a base. The example prints

```markdown
# Field notes

Read the [guide](https://example.org/guide).
```

## Choosing what to keep

| Goal | Option |
| --- | --- |
| Keep the entire cleaned page | `extract: "full"` |
| Compare the article with the page | `includeFullPage: true` adds `fullPageMarkdown` |
| Keep short facts such as prices and specifications | `pageFacts: true` |
| Exclude your own interface | `sanitize: { extraStripSelectors: ["#my-panel"] }` |
| Keep link labels without destinations | `mode: "no_links"` |

## Before using the output

- Review `omissions` and `warnings` when completeness matters. The converter
  cannot read closed shadow roots or iframe contents.
- `detectConcealedText: true` checks supported CSS styles on a live page.
  A static DOM cannot establish what a person saw.
- `removeHiddenText: true` removes selected Unicode sequences, including
  some used in real names and writing systems. Both checks are opt-in.
- Treat page content as untrusted. Sanitize rendered HTML before displaying
  it and keep instructions from captured pages separate from your own.

See the [API reference](https://github.com/iWhatty/page-markdown/blob/main/docs/reference.md)
for options, result fields, extraction limits and the optional
`page-markdown/trial` diagnostics.

For saved HTML where all discussion posts are inside a parsed `noscript`
fallback, try `pageToMarkdown(doc, { url, staticFallback: true })`. This can
recover alternate content when the sanitized page has no text. Check
`result.warnings` to see when recovery ran. See the
[comparison on 11 saved pages](https://github.com/iWhatty/page-markdown/blob/main/bench/field/RESULTS.md)
for examples and limitations.

## Browser size

The browser build includes Mozilla Readability, Turndown and text-sanctifier.
The main entry measures **114.4 KB minified, 41.3 KB gzip** in the current
source tree. Trial diagnostics use a separate entry. Run `npm run size` in
the repository for both totals and each dependency's contribution.

## License

Source-available under the WATT3D Source License. Review the
[LICENSE](https://github.com/iWhatty/page-markdown/blob/main/LICENSE),
[ADDITIONAL_TERMS.md](https://github.com/iWhatty/page-markdown/blob/main/ADDITIONAL_TERMS.md)
and [third-party notices](https://github.com/iWhatty/page-markdown/blob/main/THIRD_PARTY_NOTICES.md)
before distributing the package or using it commercially.
