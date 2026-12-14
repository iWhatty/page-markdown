# Run the installed examples

From the package root with development dependencies installed, pass an
existing trusted archive to the checker. Substitute the actual file path.

```sh
node test/consumer/run.mjs /path/to/page-markdown-VERSION.tgz
```

If you need a fresh archive, run `npm pack` once. It builds the declarations
through the package's prepack hook. Reuse the same archive for further checks.
Do not run this on untrusted packages. The temporary pnpm installation disables
lifecycle scripts, but the examples execute package code. Corepack and registry
access may be needed. The checker prints a SHA-256 receipt on success and
removes the temporary project on exit.

## Which example to use

- [Browser document](browser.mts) uses `capturePage(document)`. Check the
  extraction method and warnings before using the result. A short page can
  trigger fallback to the entire page and add a notice to the Markdown.
  `includeFullPage` lets you inspect a second copy without that notice.
- [Scoped element](browser.mts) uses `captureSelection(element)`. Pass an
  element after checking your selector returned a match. With
  `extract: "full"`, the method reads `full_page` even for a subtree.
  Markdown stays within that subtree. Metadata still describes its document.
- [Saved HTML](saved.mts) uses `captureSaved(html, originalUrl)`. Install
  `linkedom` to parse HTML in Node. Supply the URL to resolve relative links.
  Pass `true` as the third argument only when you want alternate content
  from parsed noscript elements in an otherwise empty static document.

The browser example compiles with strict TypeScript and Bundler resolution.
The NodeNext example uses strict mode with `skipLibCheck` because linkedom's
declarations conflict with DOM declarations. The [runtime checks](check.mjs)
execute both compiled examples and the trial entry in Node using linkedom.
They do not exercise browser rendering or computed styles.
