# Changelog

## Unreleased

- Keep a code example that follows a recovered introduction in technical articles.

- Show HTML tags in page titles as text so readers can still display the article that follows.

- Keep more technical examples and tables with sticky headings in readable capture. Skip unnecessary HTML serialization when the extracted article already covers the page.

- Separate clearly linked sets of column headings in a single table and preserve variable powers such as 10ⁿ.

- Keep units with their columns in supported two-level table headers. Preserve more numbered sections and tutorial examples.
- Copy simple MathML fractions and recognized inline TeX as code. Readable capture can skip an extra document copy.

- Keep the minus sign directly readable in numeric table cells, including decimals and measurements.

- Keep more numbered sections and grammar examples in technical specifications. Recover missing opening headings and localized title dates.
- Preserve copyable TeX from supported MathML annotations and simple standalone arithmetic.

- Avoid joining details from separate product offers during recovery. Trial diagnostics now flag restored title credits and product details.

- Readable capture can recover product options, prices and availability, article credits and linked steps in guides.
- Preserve indentation in more code examples, numeric superscripts and subscripts, stacked fractions and standalone TeX expressions.

- Linked discussions can retain nested replies when parent links are explicit. Large tables can recover missing records even when part of the grid survived.

- Readable captures can recover a discussion when the opening post alone would omit a linked thread. Ordinary articles can still omit their comments.
- Recover large data tables when article extraction drops the entire grid. Keep a full-width title above the column labels in Markdown.

- Readable capture preserves linked notes and pricing disclaimers more often and skips some chapter menus and recently viewed product lists.
- Check `extraction.emptyOutput` for notice-only or blank output and `extraction.staticFallbackUsed` for alternate content.

- For saved pages with no body text, `staticFallback: true` can recover parsed `noscript` content. The result includes a warning when this happens.
- Preserve links and code in table captions, values across mixed row and column spans, and labels inside ARIA checkboxes.
- `pageToMarkdown` now reports `extractor_error` without exception details. Hidden-text cleanup also covers omitted tab labels.
- Invalid conversion options now throw early. Check mode names, boolean flags and extraction thresholds.
- Link removal now handles escaped parentheses and quoted titles, and preserves literal Markdown inside multi-backtick code spans.
- Each `createTurndown()` call now returns an independent converter. Keep that instance to reuse custom rules. Other conversions use the default rules.

## 0.3.3 - 2026-12-12

- With `removeHiddenText` enabled, lone U+FE0E and U+FE0F selectors after ordinary letters are now removed and counted. Presentation selectors after pictographs and in keycaps are kept.
- The `removeHiddenText()` helper reports an optional `sequence` on removed ideographic and Mongolian selectors. TypeScript callers can read it on `HiddenRun`.
- Hidden-text cleanup replaces unpaired UTF-16 surrogates so removing an invisible character cannot create a different character.

## 0.3.2 — 2026-11-16

- Fix a slowdown on pages with many in-page links, such as footnotes, present
  in 0.3.0 and 0.3.1. The check for skippable boxes searched the page once per
  link; it now looks each target up once. A page with 8,000 footnotes converts
  in about 6 s instead of over 200 s, and output is unchanged.
- AP News photos appeared as code blocks and repeated captions. Images now render as images and matching captions appear once.
- Gallery photos repeated captions and credits on Ars Technica's MacBook Pro review; each now appears once, with the caption before the credit.

## 0.3.1 — 2026-11-14

- Add the separate `page-markdown/trial` entry and declarations for diagnostics
  only. Ordinary `page-markdown` consumers do not ship trial code. The main entry
  throws `TrialEntryRequiredError` for `diagnostics: "trial"`, directing callers
  to the trial entry. The main bundle ceiling remains 86 KB.
- On the trial entry, add independent `diagnostics: "off" | "trial"` (default OFF). OFF branches
  before diagnostic setup, association, provenance and finalization; detector
  bounds and conversion output remain unchanged.
- Trial diagnostics expose canonical source identities and UTF-16 ranges,
  fingerprints, lifted-run links, pending-opacity element locations, consulted
  unsupported-colour encounters, bounded populations and extraction membership.
  Inert provenance is stripped before Markdown/custom extraction; code and aside
  transformations preserve ranges. Custom/unverifiable output is unmatched.
- Bound source census, metadata and inert provenance work; caps report
  incomplete/unknown coverage. Keep additions separate from extraction and
  warn that downstream consumers can still receive concealed text.
- Extend count-based cost, fixture parity, hand-labelled range and mutation
  controls.

## 0.3.0 — 2026-11-13

- Build the live-style report with `npm run report:build`, then open `.browser-test/concealment-report.html` in an already running browser.

- **Opt-in:** enable `detectConcealedText: true` to separate text concealed by
  supported live source-document computed styles:
  `display:none`, hidden/collapsed visibility, zero opacity, zero font size and
  supported empty clips (including nonzero zero-area rects; legacy `clip`
  requires absolute/fixed positioning), transparent text and text exactly
  matching its own or nearest opaque background
  into capped `concealedText`, with uncapped omission
  counts and notices in both Markdown outputs. Detection is off by default;
  Disabled detection makes no style calls.
  Static documents retain previous output.
  Whitespace-only groups are excluded from entries, totals, truncation and
  notices, also correcting slice 1; substantive groups retain original
  whitespace and UTF-16 counts.
  Source whitespace is removed for display-none and zero-font-size runs; other
  reasons retain whitespace-only runs and replace substantive runs with one
  ordinary space only when their original text starts or ends with JavaScript
  whitespace.
  The check reports computed, static-only, disabled or incomplete capability.
  Short tabs and existing answer/code exceptions remain; independent reasons
  still lift text and can change extraction choice and tab omissions.
  Opacity-applicable transitions and named animations with nonzero durations
  retain text with a warning; this scroll-reveal rule remains provisional
  pending real-site evidence and Astra review.
  Colour detection handles computed sRGB rgb()/rgba() only, for own text.
  OKLCH and Display P3 computed colours are not parsed, so even white text on
  white in those forms can stay in the output.
  Measured in Chrome 157 on Windows, on one machine, using synthetic pages
  of 20,006 elements built from `95bf97d`, with five warmed alternating pairs
  per page: full conversion with detection added a paired-median 100.5 ms
  on the deep page and 108.5 ms on the shallow page, about 12.5% each.
  Both full-conversion targets (at most 25% and at most 250 ms added) were met.
  The sanitize stage with detection (including preparation and lift) added
  about 127 ms on either page. The earlier candidate (`2a3b0b5`) added about
  442 ms deep and 340 ms shallow by a difference of medians, which is not
  directly comparable. This is not a general performance guarantee;
  real-site cost is not yet measured.
  Chrome is the only browser tested; Firefox and
  Safari are untested.
  Unknown colours, missing opaque backgrounds, intervening translucent layers
  or images, text clipping, differing text fill, shadows and strokes prevent
  equality detection. Fully transparent text fill is detected when no other
  effect paints the text. Near-colour matches and partially transparent text
  with non-zero alpha (including alpha 0.01) are not detected. White text on a
  page with no declared
  opaque background is not detected: the root background is unknown.

- Boxes a page marks as skippable are left out of the article: a box that opens with a
  link to the end marker it closes with, as BBC's "most read" and podcast boxes do in
  every language. Boxes holding a quote, embed, code or table stay.
- Malformed web links keep their text without a link even in browsers that accept spaces in hostnames.
- Table cells with `rowspan="0"` span to the end of their row group, including with `colspan`.
- Text-only output keeps image alt text without URL fragments from parentheses or titles.
- Captions survive in single-column, nested and code-bearing tables.

- **AP News linked names to impossible web addresses.** Malformed hrefs such as
  `https://ron%20desantis/` now keep their text without a link when a base URL is
  available.
- **Linked story headings stay headings.** On BBC News, card headlines appeared
  inside link text and the logo left an empty heading. Headlines now link from
  real headings, card text and images stay, and emptied headings are removed.
- **Note labels stay.** Readability removed Docker's `.admonition-header` because
  its name holds "header", so its Warning, Note and Tip labels were lost. Each now
  opens its blockquote in bold.
- **Spanned cells fill their columns.** A cell with `colspan` used to fill one
  column and leave blanks, so Tailscale's "Unlimited" across all plans read as
  Personal only. Its value now repeats in each column it covers, except when it
  spans the whole row, as a caption does.
- **FAQ answers inside `<details>` survive.** Readability dropped a one-paragraph
  answer wrapper with a link in it: Tailscale's answer on SSH check mode.
- **Ars Technica's MacBook Pro review repeated photo captions and left its kicker
  as body text.** Matching lightbox captions and image descriptions now appear
  once, distinct alt text and gallery images stay, and the kicker reads as a label.

## 0.2.0 — 2026-11-07

Fixes for pages that lost their main content while reporting a normal extraction.

A minor version because results change in ways callers can see. `omissions` has two
new kinds, `inactive_tabs` and `comments`, so an exhaustive `switch` on `kind` in
TypeScript stops compiling. `extraction.method` can be `main_content` on pages that
used to report `readability`, those pages come out longer, and some outputs gain a
closing line.

- **Threads and product grids keep their content.** When Readability keeps less
  than `minExtractShare` (default 0.4) of the page's main content and misses at
  least 500 characters, the main content is used, without navigation, asides and
  forms. `extraction.method` is then `main_content`, `fallbackReason` is
  `extracted_small_share_of_page`, and `warnings` says so. Word recall on a Lobsters
  thread goes from 36% to 100%, and on an IKEA category page from 50% to 95%. These
  pages keep more clutter: IKEA's precision falls from 92% to 30%.
- **Layout class names no longer cost a block its place.** Readability's clutter
  list matches "scroll" and "hidden" in Tailwind's `scroll-mt-2`, `overflow-hidden`
  and `md:hidden`, and it removed what carried them: every code block in Docker's
  install guide and the plan cards on Tailscale's pricing page. Proven live on both.
- **Icon-only table cells say something.** A cell holding only an SVG came out
  empty, so a comparison table couldn't say which plan has what. It now shows the
  icon's accessible name, else `✓`, `–` or `✗` for those simple shapes, else
  `[icon]`. On Tailscale, 114 ticks and 25 dashes where there were empty cells.
- **More cases fall back to the main content,** and say so with their own
  `fallbackReason`. `extracted_site_menu`: Readability chose a container above
  `<main>` and kept the site's menu (BBC News). `extracted_few_sections_of_page`:
  it kept under 1.5 times `minExtractShare` of the main content and lost most of the
  page's h2 sections, as on Adafruit's product page, which lost its price, stock and
  technical details. Headings that are a link to another page don't count, so story
  cards around an article, as on The Register, don't trigger it. The product page
  keeps more clutter this way, including its "May We Also Suggest" list. Proven live
  on all three.
- **The fallback keeps collapsed answers.** Hidden text of 40 characters or more
  straight after a button or summary is kept, so an FAQ isn't lost when a page
  hides its answers with inline styles. Proven live on Allbirds' FAQ.
- **Tab panels hidden by a class name keep their text.** Readability removes
  `class="hidden"`, so Docker's "Specific version" install tab was lost live with
  no closing line. Inactive panels are now recognized by that class too, and Docker's
  `aria-role` tab strips are read as tabs. Proven live on Docker.
- **Shadow limits no longer erase a whole host.** A host over the limit keeps what
  fits, limits apply per host in the page's own tree so a large site header can't
  use up the article's budget, and `warnings` now reports the cut.
- **Slotted page content no longer counts against the shadow limit.** Material Web
  puts its whole article in one host's slot, so the limit cut it off partway
  through. Proven live on Material Web, Adobe Spectrum and Red Hat (no cut), though
  no live page has yet gone over the limit.
- **Headings survive clutter-like names.** Readability removed headings named like
  Docusaurus's `anchorTargetHideOnScrollNavbar`. Permalink text ("Section titled",
  "Direct link to") goes too.
- **Permalinks are recognised by where they point.** A link to a heading's own id,
  inside or beside it, is removed whatever its class or wording. Short headings
  beside one ("Types", "Usage") were being dropped by Readability as clutter:
  five on Material Web's button page.
- **Page facts skip more junk:** headings inside or holding a link (another story's
  teaser), values holding form controls, and cookie settings.
- **An article above its comments stays an article.** Comments outweighing the
  article made the main-content fallback fire, four times the length on a real
  page. Readability's result now stands when what it kept isn't itself a comment,
  and `omissions` gets `comments`.
- **Hidden text no longer counts or comes through in the fallback,** except code
  behind a "Show code" toggle.
- **Tabs read as one document.** Inactive panels are kept under their tab's name,
  in place of a tab strip of dead links. A panel over 5,000 characters is left out
  and named (`stats.standardization.omittedTabs`, `omissions` kind `inactive_tabs`).
- **Note asides survive,** as blockquotes: Readability removes every `<aside>`.
- **What changes the content says so in the Markdown too:** a fallback, a removed
  JSON line, left-out tabs and comments each add a closing line, since a caller may
  pass on only the Markdown. The shadow notice stays last.
- **Too little from Readability uses the page's `<main>`,** when it marks one with
  enough text, before the full page.
- **`stats.pageTextChars`** counts the page's text. A capture is a snapshot of the
  DOM at call time: a caller can re-capture until the number settles.
- **Headlines:** a site-wide `og:title` no longer replaces the page's H1, and a badge
  after an H1's title is dropped. A heading that is wholly a link to itself becomes
  plain text.
- A link around block content stays on one line, and `.ad-label` counts as an ad.
- The browser bundle grows to about 75.4 KB minified; the size ceiling is now
  76 KB.
- **The browser run no longer launches by default.** Launching browsers from agent
  sessions has crashed this machine. `npm run test:browser` now needs
  `PAGE_MARKDOWN_ALLOW_BROWSER_LAUNCH=1`, set by a person in their own shell;
  without it the run builds its page, launches nothing and exits with an error.
  It is no longer part of `npm run ci` or `prepublishOnly`.

## 0.1.5 — 2026-11-04

Content-fidelity fixes, each with a new fixture run in Node and in the browser:

- **Code blocks keep their lines.** Lines marked up with `<br>` or block
  elements (Docusaurus and similar highlighters) came out joined on one line.
- **Copy buttons stay out of code.** A `<button>` inside `<pre>` leaked its
  label into the code and lost the language. Whitespace around the `<code>`
  no longer loses the fence.
- **Text beside a heading is kept.** A `<div>` holding a heading and bare text
  was replaced by the heading, deleting the text.
- **Row spans keep columns aligned.** Later cells shifted left. A spanned cell
  now repeats in each row of a GFM table, and block-rendered tables label cells
  by their true column.
- **Large tables no longer freeze the page.** Table checks ran once per cell,
  so time grew with the square of the size: 500 rows took about 8 seconds in
  Chrome.
- **Modes leave more code alone.** Fences in list items and blockquotes, and
  inline code, were edited by `no_links`, `text_only` and blank-line cleanup.
- **A lead paragraph is no longer doubled** when it starts with a link or holds
  an entity such as `&lt;`.
- **Script links are caught however they are written.** `javascript:` with an
  embedded newline, tab or control character got through, as did `vbscript:`
  and `data:`. These links keep only their text. Images with such a source are
  dropped.
- **`<base href>` is respected** for links and images.
- **A linked image with empty alt is kept.**
- **An ad marker on `<body>` no longer empties the page.** Sites put page-wide ad
  settings there (`data-ad-unit` on heise.de), and the ad filter removed the whole
  body. `<html>` and `<body>` are never treated as ads; ads inside them still are.
- `stats.markdownChars` now matches the returned Markdown.
- The browser bundle grows to about 67.2 KB minified; the size ceiling is now
  68 KB.

- **TypeScript types.** Declarations for `pageToMarkdown`, its options, the full
  result and every stage export are generated from the JSDoc in `src` into
  `dist/types`, through a `types` condition in `exports`. The result is
  documented in a README table. `npm run typecheck` is part of `npm run ci`: it
  checks `src` against its JSDoc, checks a consumer file with `tsc`, and checks
  the declarations against real output from every fixture, in both directions.
  Only comments change in the existing modules; the bundle is the same size.
- **Bench.** `npm run bench` adds a Readability + Turndown baseline, word recall
  and precision, and 11 held-out pages whose probes were committed before any
  engine ran on them. The headline changes from 32/32 against 11/32 to 84/100
  against 74/100 and 61/100 on the held-out pages; see `bench/RESULTS.md` for the
  failures. `bench/fetch-pages.mjs` now decodes by declared charset and keeps the
  last good copy when a fetch fails. `npm run bench:write` updates
  `bench/RESULTS.md`; `npm run bench` only prints.
- **Licence summary.** The README now says in plain words who can use the package
  free and who needs a commercial licence, and how to ask for one. The licence
  itself is unchanged.
- **Browser run.** `npm run test:browser` runs the golden fixtures in
  headless Chrome or Edge, with the browser's own DOM, and checks what Node
  can't show:
  - the live document is left unmodified;
  - real open shadow roots are captured, nested roots and slotted children
    included;
  - closed shadow roots stay out.

  It is part of `npm run ci` and needs no new dependencies. The package's output
  in Chrome and Edge matches its Node output.

## 0.1.4 — 2026-11-02

- **text-sanctifier 1.3.8** (was 1.3.3). `removeHiddenText` now also removes
  runs of reserved tag-plane code points (U+E0080–U+E00FF, U+E01F0–U+E0FFF),
  which 1.3.3 did not find, and reports them as `hidden_reserved_tag_plane`.
  The browser bundle grows to about 65.6 KB minified.
- A test checks that every run kind text-sanctifier can report has an
  omission note, so a new kind fails `npm run ci` instead of reaching users
  with no note.
- A test fails when any source, test, fixture or doc file holds a raw
  invisible or control character. A test regex in 0.1.3 held four, written
  by an editing tool that expanded `\u` escapes; they never shipped, since
  tests are not in the package.

## 0.1.3 — 2026-10-30

First release on npm. `npm run ci` (contract suite and size check) is the
local gate before a commit; there is no cloud CI. The size ceiling is 66 KB
minified.

Content-fidelity fixes:

- **Title heading kept beside shell comments.** A `# comment` line in fenced
  code no longer counts as the article's top-level heading, which had
  suppressed the `# <headline>` line.
- **Every pipe in a table cell is escaped.** `a || b` escaped only its first
  pipe, which added a column and broke the table.
- **Images beside a heading survive.** A heading wrapper that also holds an
  image (or picture, video, audio) is no longer unwrapped to the bare heading.
- **`no_links` keeps linked images intact.** `[![alt](img)](href)` became
  `![alt](href)`, an image pointing at the link target; the image is now kept
  as it was.
- **Code in tables stays fenced.** A GFM cell is one line, so a data table
  holding `<pre>` code (Wikipedia's syntax examples) was flattened to inline
  code, losing its line breaks and indentation. Such a table is now rendered
  as blocks: each cell under a bold label from its column header (or its row
  header, for infoboxes), with code as verbatim fences. Tables without code
  are still GFM grids.
- Code language from MediaWiki's `mw-highlight-lang-*` class.
- At most one blank line beside a fenced block.
- Five new regression fixtures, one per fix.

Hidden text (opt-in):

- **`removeHiddenText: true`** removes runs of tag characters, variation
  selectors and invisible operators, which people can't see but models read
  (hidden prompt instructions). It applies to the Markdown, fenced code
  included, and to `fullPageMarkdown` and `metadata`. The England, Scotland
  and Wales flags and a lone emoji or text presentation selector are kept.
  `omissions` gets `hidden_tag`, `hidden_variation_selector` and
  `hidden_invisible_operator` entries with `count` (runs) and `chars` (code
  points). `removeHiddenText` is exported. Default output is unchanged.
- New runtime dependency: text-sanctifier 1.3.3 (first-party, no
  dependencies), for its `text-sanctifier/hidden` run finder. About 1.5 KB
  minified in the browser bundle.
- New contract fixture `hidden-text.html`, written with character references
  so it holds no raw hidden characters.

## 0.1.2 — 2026-10-23

- **Page facts (opt-in).** `pageFacts: true` appends a `## Page facts` list
  of short label/value pairs that sit outside the extracted article: a
  package sidebar's version, license and downloads, spec and price rows,
  infobox rows. Readability drops these asides, which suits reading but
  loses the answer to "which version?". Pairs come from a heading followed by
  a short value, `<dt>`/`<dd>`, and two-cell table rows. Values already in
  the article, sentences, link lists, lone non-data links and anything in
  navigation, header, footer or forms are skipped. `extraction.pageFacts`
  counts them; `collectPageFacts` is exported. Default output is unchanged.
- New regression fixture: a package page whose version lives only in the
  sidebar.

## 0.1.1 — 2026-10-22

Fixes from the first in-browser comparison (MDN, Wikipedia, the Python docs,
GitHub):

- **Tables never come out as raw HTML.** Own GFM table rules replace the
  plugin's:
  - a header row is used even when the table has none;
  - colspans are padded with empty cells;
  - cell content is flattened to one line (code, lists, line breaks);
  - pipes are escaped;
  - layout and nested tables are rendered as blocks.
- **Dropped lead paragraph restored.** When the extractor leaves out a
  paragraph that matches the meta description (MDN's heading-less first
  section), it is put back first. `extraction.leadRecovered` reports it, and
  `recoverLead: false` turns it off.
- **Clean title heading.** The page's own H1 (permalink sign removed) when
  the title contains it, else `og:title` or the title, without a site-name
  segment at either end. It is exposed as `metadata.headline`.
- **Smaller bundle.** Strikethrough and task-list rules are now built in, and
  `@joplin/turndown-plugin-gfm` is no longer a dependency. The browser bundle
  is 60.2 KB minified, down from 61.7 KB.

## 0.1.0 — 2026-10-22

First release.

- `pageToMarkdown(document, options)`: sanitize → standardize → extract →
  convert → clean, returning Markdown, metadata, extraction details,
  omissions, warnings and stats.
- **Sanitize.** Builds an inert clone and inlines open shadow DOM within node,
  character and depth limits, with an omission notice past them. Removes
  scripts, styles, `noscript`, meta and link tags, and ads, plus any
  `extraStripSelectors`.
- **Standardize.**
  - Turns `<pre>` into fenced code, with the language from
    `language-`/`lang-`/`highlight-` classes or `data-lang`.
  - Unwraps heading wrappers and removes edit and permalink widgets.
  - Removes empty and `javascript:` links.
  - Makes links and images absolute and resolves lazy images; drops inline
    `data:` images.
- **Extract.** Mozilla Readability on a copy of the clone, falling back to the
  full page when it finds nothing or too little. Optionally restores the title
  heading.
- **Convert.** Turndown with GitHub-flavoured tables and strikethrough.
- **Clean.** Fence-safe. Keeps short lines and `<br>` hard breaks, removes only
  verified single-line JSON documents, and offers `full`, `no_links` and
  `text_only` modes.
- **Metadata.** Meta tags, JSON-LD (`@graph` included), canonical URL and
  language.
