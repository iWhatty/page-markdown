# Static HTML field review, 2026-12-14

Eleven saved pages, five converters and a second configuration of page-markdown.
These results describe the source at `c5f71f4`. The published package
may differ. The static option was developed after seeing the forum failure.
This is a diagnostic set, not a held-out accuracy estimate.

| Converter | Recall % | Precision % | Word F1 % | Median ms |
| --- | ---: | ---: | ---: | ---: |
| page-markdown | 87.8 | 88.1 | 86.1 | 36.2 |
| page-markdown-static | 96.9 | 93.2 | 94.7 | 35.9 |
| Defuddle | 97.8 | 93.0 | 95.0 | 95.2 |
| Readability+GFM | 87.9 | 81.5 | 83.9 | 21.8 |
| Turndown+GFM | 90.9 | 63.0 | 71.9 | 16.5 |
| NodeHtmlMarkdown | 90.8 | 69.9 | 76.5 | 11.6 |

## Where the differences matter

- **Discussion threads.** All 20 posts were in a parsed noscript subtree.
  Default capture returned no discussion. With `staticFallback: true`, all 20
  posts were represented in the output. This single page accounts for the
  score change. The other ten output hashes matched.
- **Developer documentation.** Python collections has 45 preformatted blocks.
  page-markdown and Defuddle rendered 45, Readability + GFM rendered 4.
  On both MDN pages, page-markdown flattened a single-column specification
  table into prose while preserving the reference link. Defuddle kept a table.
- **Noise.** The government guide retained navigation. The science reference
  includes title, authors and abstract only, so extra bibliographic material
  counts against precision even if a reader would find it useful.
- **Large pages.** The median hides a long tail. Wikipedia took 737 ms for default
  page-markdown. Profile that case before optimizing the common path.

## Word F1 by page

| Source | Reference words | Default | Static | Defuddle | Readability + GFM | Turndown + GFM | NodeHtmlMarkdown |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [mdn-map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map) | 1300 | 98.1 | 98.1 | 96.1 | 99.2 | 83.5 | 82.6 |
| [es-mdn](https://developer.mozilla.org/es/docs/Web/JavaScript/Reference/Global_Objects/Promise) | 2924 | 98.4 | 98.4 | 97.5 | 98.7 | 90.7 | 90.0 |
| [python-collections](https://docs.python.org/3/library/collections.html) | 6623 | 99.9 | 99.9 | 98.9 | 98.0 | 95.3 | 97.8 |
| [rust-ownership](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html) | 4327 | 99.6 | 99.6 | 99.9 | 99.6 | 99.6 | 99.3 |
| [wiki-tea](https://en.wikipedia.org/wiki/Tea) | 10970 | 99.4 | 99.4 | 96.5 | 92.6 | 72.9 | 93.3 |
| [book](https://books.toscrape.com/catalogue/the-requiem-red_995/index.html) | 230 | 88.0 | 88.0 | 92.2 | 81.0 | 79.9 | 87.1 |
| [forum-python](https://discuss.python.org/t/pep-703-making-the-global-interpreter-lock-optional-in-cpython-acceptance/37075) | 2973 | 0.2 | 94.5 | 96.2 | 0.0 | 0.0 | 0.0 |
| [policy](https://www.gov.uk/renew-adult-passport/renew) | 278 | 91.8 | 91.8 | 99.8 | 91.8 | 53.6 | 53.5 |
| [blog](https://www.paulgraham.com/ds.html) | 4368 | 99.7 | 99.7 | 99.9 | 99.7 | 86.2 | 100.0 |
| [science](https://arxiv.org/abs/1706.03762) | 197 | 72.4 | 72.4 | 71.0 | 63.0 | 33.4 | 40.6 |
| [manual](https://www.postgresql.org/docs/current/datatype-numeric.html) | 2431 | 99.7 | 99.7 | 96.7 | 99.7 | 95.9 | 97.5 |

## Method and limits

[review.mjs](review.mjs) defines the reference regions by CSS selector.
They are used for scoring only. The essay uses the whole body. Other pages
use a narrower target such as the article, discussion posts or product details.
These are editorial choices. Four failed fetches are recorded in [pages.txt](pages.txt)
and excluded from every score.

Each engine receives the same decoded HTML, without client-side rendering.
Defuddle 0.19.13 runs with asynchronous enrichment disabled. Readability 0.6.0
uses the body if extraction fails. Both Turndown 7.2.4 baselines use the GFM
plugin 1.0.2. NodeHtmlMarkdown 2.0.0 and plain Turndown convert whole pages,
so navigation can lower their precision. The DOM adapters differ between tools.

Markdown-it 15.0.3 renders Markdown with raw HTML disabled. We compare
lowercased NFKC word counts using Intl.Segmenter. Each reference occurrence
can match once. Recall divides matches by reference words, precision by output
words. F1 is twice the matches divided by the sum of both word counts.
Each column averages page scores equally. This ignores order, link destinations,
visual fidelity, code correctness and whether instructions in a page are safe.

Node v24.20.0 on Windows. After one warm-up per page, measure three passes
rotating the starting engine. Time includes parsing and conversion, excludes
fetch, scoring and disk writes. Report the median of page medians. Output hashes
must match across passes. Small differences are inconclusive.

## Repeat from the package root

Install the package's development dependencies first. The comparison dependencies
live in a separate private directory. Use an idle machine for timing and follow
the host quiet-window rules when running in the gallery checkout.

```sh
cd bench/field
corepack pnpm --ignore-workspace install --frozen-lockfile --ignore-scripts
cd ../..
node bench/fetch-pages.mjs --field
node bench/field/review.mjs
node bench/field/review.mjs --timed
```

Keep the local snapshots for like-for-like comparisons. Re-fetching can change
the inputs. Compare the decoded hashes in [the run record](run.json) to your
local results. The runner writes Markdown and scores under `.bench/field/`.
Third-party HTML and generated Markdown stay out of Git.

### Additional checks available in later revisions

Run `node --test bench/field/structure.test.mjs` to check the scoring rules.
New score files include counts of matched, missing and extra ordered headings,
links with resolved destinations, preformatted blocks and table cells keyed
by first column and header. Complex grids and tables without a header row
are counted separately. Inspect those manually.

On Node 24, run `node --expose-gc bench/field/profile.mjs` under an exclusive
timing window. An optional source directory lets you profile an earlier
checkout. This writes seven samples per page after warm-up and checks the
Markdown hash against an uninstrumented conversion. Heap deltas measure
the change during capture and can include garbage. They do not measure peak
or retained memory.

To measure a change, pass two separate source directories to the profiler.
It alternates baseline and candidate order over ten pairs per page, checks
each whole capture against the uninstrumented baseline, and writes
`.bench/field/paired.json`. Isolate the optimization from intentional
changes to output. Both source directories must resolve the same dependencies.

For a separate memory check, run
`node bench/field/memory.mjs <baseline-src> <candidate-src>` in an exclusive
window. Each input runs in four isolated Node processes in ABBA order. The
report in `.bench/field/memory.json` separates process high-water RSS from
heap samples after warm-up and after six conversions with explicit GC.
The latter include runtime caches. Short runs cannot rule out long-term leaks.
