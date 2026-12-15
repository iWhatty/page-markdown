# page-markdown API reference

## Custom conversion rules

`createTurndown()` gives you an independent converter with the package's
Markdown rules. Keep the instance and call its `turndown` method for each
fragment that needs your rules. The defaults in `pageToMarkdown` and
`htmlToMarkdown` stay unchanged.

```js
import { createTurndown } from "page-markdown";

const converter = createTurndown();
converter.addRule("highlight", {
  filter: "mark",
  replacement: text => "==" + text + "=="
});
console.log(converter.turndown("<p>Read <mark>this</mark></p>"));
// Read ==this==
```

## Options

| Option | Default | Meaning |
|---|---|---|
| `url` | the document's URL | Base for absolute links and images |
| `extract` | `"readable"` | `"readable"` (Readability with main-content or full-page fallback), `"full"`, or a function `(docCopy) => { html, method }` |
| `minExtractChars` | `100` | Below this, Readability falls back to a sufficiently long `<main>` or `[role="main"]`, else the full page; custom extractors fall back to the full page |
| `minExtractShare` | `0.4` | When Readability keeps less than this share of the page's main content (and misses at least 500 characters), the main content is used instead: forum threads and product grids. `0` turns it off |
| `includeFullPage` | `false` | Also return `fullPageMarkdown` |
| `includeTitle` | `true` | Add `# <headline>` to Readability or main-content output when no H1 remains; skipped in `text_only` mode |
| `recoverLead` | `true` | Restore a lead paragraph the extractor dropped, when it matches the meta description |
| `pageFacts` | `false` | Append `## Page facts`: short label/value pairs outside the article (a sidebar's version or license, spec rows, infobox rows) that the extractor dropped. `extraction.pageFacts` counts them |
| `removeHiddenText` | `false` | Remove text hidden from people but read by models: runs of tag characters, variation selectors, invisible operators and reserved tag-plane code points, found by [text-sanctifier](https://github.com/iWhatty/text-sanctifier)'s `findHiddenRuns`. Applies to `markdown` (fenced code included), `fullPageMarkdown` and `metadata`. The England, Scotland and Wales flags are kept, along with lone presentation selectors after pictographs or in keycap sequences. A selector after an ordinary letter is removed. `omissions` gets one entry per kind (`hidden_tag`, `hidden_variation_selector`, `hidden_invisible_operator`, `hidden_reserved_tag_plane`) with `count` runs and `chars` code points removed from `markdown` |
| `mode` | `"full"` | `"no_links"` keeps link text; `"text_only"` also drops structure. Fenced code is never changed |
| `sanitize` | see `DEFAULT_SANITIZE_OPTIONS` | `stripAds`, `extraStripSelectors` (e.g. `["[data-app-overlay]"]`), shadow limits, which apply per host in the page's own tree and don't charge slotted page content |
| `readability` | `{}` | Passed to Readability |
| `staticFallback` | `false` | For static documents without computed styles, retry an empty sanitized body with parsed `noscript` elements. The retry defaults to full-page extraction and adds a warning. An explicit `extract` still applies. |

Readable extraction can recover a thread from a separate table of linked
comments. It preserves source order and nests replies up to 16 levels when
a unique "parent" control points to an earlier, still-open ancestor.
Ambiguous links do not establish parentage. Ordinary articles can still
omit comments. Inspect `omissions` for that decision.

If Readability retains less than 1.5 times `minExtractShare` of the main
text, losing a large labelled grid can trigger `extracted_missing_data_table`.
When any table survives, the check samples up to nine records per eligible
grid. At least three and at least half the sampled rows must be missing.
This can miss isolated losses or repeated values. Set `minExtractShare: 0` to disable these share
checks, or use `extract: "full"` to bypass article selection altogether.

Use `pageToMarkdown(doc, { url, staticFallback: true })` for saved HTML where
the only copy of a discussion or article is in a scripting-disabled fallback.
Only use this if you want that alternate content. It can differ from what a
browser displays. The retry skips element inputs, raw text and explicit
`sanitize.stripNoscript: true`. It respects your selector exclusions.

Invalid modes, extraction choices, diagnostics, boolean flags and selector
list types throw `TypeError` before conversion. Thresholds must be finite.
`minExtractChars` must be nonnegative and `minExtractShare` must be between
0 and 1 inclusive. Invalid thresholds throw `RangeError`.
The low-level `extractContent` helper can include exception details in its
fallback reason. Use `pageToMarkdown` for results you plan to share.

The stages are also exported for advanced use: `sanitizeToInertDocument`,
`standardizeDocument`, `extractContent`, `htmlToMarkdown`, `cleanMarkdown`,
`applyMode`, `collectMetadata`, `collectPageFacts` and `removeHiddenText`.

## Result

`pageToMarkdown` returns:

| Field | Type | Meaning |
|---|---|---|
| `version` | `string` | The package version that made this result |
| `markdown` | `string` | The Markdown |
| `fullPageMarkdown` | `string?` | The whole page as Markdown. Present only with `includeFullPage` |
| `metadata.url`, `canonicalUrl` | `string` | The page URL; the canonical link, else the page URL |
| `metadata.documentTitle`, `title` | `string` | The `<title>`; og:title or twitter:title, else the JSON-LD headline, else the `<title>` |
| `metadata.description`, `author`, `published`, `modified`, `siteName`, `lang` | `string` | From meta tags and JSON-LD, `""` when the page doesn't state them. `siteName` falls back to the hostname |
| `metadata.headline` | `string?` | The heading chosen for the capture |
| `metadata.extractedTitle` | `string?` | Title reported by the extractor |
| `metadata.byline` | `string?` | Recognized title-block byline, otherwise the extractor's byline. Readable capture excludes matching product review credits. |
| `extraction.method` | `string` | `"readability"`, `"main_content"`, `"full_page"`, or the name a custom extractor gave |
| `extraction.staticFallbackUsed` | `true?` | The capture used parsed noscript content. This describes the source even if no text survived conversion. |
| `extraction.emptyOutput` | `true?` | Primary Markdown was blank after cleanup and before notices. A notice may still make the returned string nonempty. Absence of this flag does not guarantee complete coverage. |
| `extraction.fallbackReason` | `string?` | Why extraction fell back: `extracted_small_share_of_page`, `extracted_site_menu`, `extracted_few_sections_of_page`, `extracted_partial_discussion` or `extracted_missing_data_table` use the main content; `extractor_found_nothing`, `extracted_text_below_minimum` or `extractor_error` use a sufficiently long main-content region for Readability, else the full page. Custom extractors fall back to the full page |
| `extraction.leadRecovered` | `true?` | A dropped lead paragraph was restored |
| `extraction.pageFacts` | `number?` | How many facts `pageFacts` appended |
| `omissions[]` | `{ kind, count, note, chars? }` | What was left out or removed. `kind` is `shadow_content`, `json_line`, `inactive_tabs`, `comments` or a `hidden_*` kind; only `hidden_*` entries have `chars`. All but `hidden_*` also add a closing line to `markdown`, as a fallback does, so a caller that passes on only the Markdown still says so |
| `warnings[]` | `string` | Read these before trusting a capture: a fallback, or shadow content cut off at the capture limit, in which case the main content may be missing |
| `stats.mode` | `string` | The output mode used |
| `stats.extractedHtmlChars`, `convertedChars`, `markdownChars` | `number` | Sizes at each step. `markdownChars` is the returned Markdown's length |
| `stats.pageTextChars` | `number` | Whitespace-normalized text length of the standardized page at capture time |
| `stats.standardization` | `object` | Counts of what standardizing changed: `lazyImagesResolved`, `inlineImagesDropped`, `scriptLinksUnwrapped`, `invalidLinksUnwrapped`, `emptyLinksRemoved`, `preWrapped`, `headingWidgetsRemoved`, `headingsUnwrapped`; `omittedTabs` lists labels of inactive panels left out |

A `?` marks a field that is absent, not empty, when it doesn't apply.

## Concealed text (opt-in)

Detection is off by default. Enable it for a live document:

```js
const result = pageToMarkdown(document, {
  detectConcealedText: true,
  includeFullPage: true,
});
```

Supported computed styles separate concealed DOM text from the article and
return it in `concealedText` as `{ reason, chars, text }` blocks. Text is capped
at 2,048 UTF-16 units per block, 16,384 total and 100 entries;
`concealedTextTruncated` reports capping. Omission counts and character totals
are uncapped. A `Concealed text omitted:` notice appears in both `markdown`
and `fullPageMarkdown` when text is captured.

The seven reasons are `display_none`, `visibility_hidden`, `opacity_zero`,
`font_size_zero`, `clipped`, `transparent_text` and `same_color`. Supported
clips are zero-area legacy rectangles on absolute/fixed elements,
`inset(50%)` and zero-radius circles. Colour checks compare computed sRGB
rgb()/rgba() values for an element's own text against its own or nearest
declared opaque background.

`concealmentCheck` is `disabled` by default (no computed-style calls),
`static-only` when enabled without a computed-style API, `computed` after a
successful check, or `incomplete` if the capability probe or a consulted
property fails. Detection applies to live documents only; enabled static
input retains its previous output. A top-level `detectConcealedText` option
takes precedence over `sanitize.detectConcealedText`, then the default false.

Limits include white text with no declared opaque background, non-zero alpha,
near-colour matches, and unparsed OKLCH and Display P3 colours. Intervening
images or translucent backgrounds and uncertain text painting effects prevent
colour equality detection. Existing short inactive tab, collapsed answer and
code wrapper exceptions remain; independent concealment reasons still apply.
Off-screen or covered text, attributes, metadata and custom-extractor output
are outside this check.

The scroll-reveal rule is **provisional**: zero-opacity content with an
opacity-applicable transition or named animation of nonzero duration stays
in place with a warning. A declaration does not prove it will appear, and a
page can use one to evade detection. Real-site validation is still required.
Chrome is the only browser tested; Firefox and Safari are untested.

## Trial diagnostics (0.3.1, opt-in)

Import `pageToMarkdown` from **`page-markdown/trial`** for diagnostics only.
Ordinary consumers importing `page-markdown` do not ship trial code. The main
entry throws `TrialEntryRequiredError` if passed `diagnostics: "trial"`, with
an instruction to use the trial entry, so a missed import migration is explicit.

On the trial entry, `diagnostics: "off" | "trial"` defaults to `"off"`, independently of
`detectConcealedText`. OFF creates no diagnostic state and adds no ordinary
content reads, explicit allocations or collection writes. Trial captures are
instrumented observations; exclude them from ordinary conversion timing.

```js
import { pageToMarkdown } from "page-markdown/trial";

const { markdown, diagnostics } = pageToMarkdown(document, {
  detectConcealedText: true,
  diagnostics: "trial",
});
```

The optional `diagnostics` result uses `page-markdown.trial.v1` and contains:

- `blocks`: ordered source segments with IDs, locators, fingerprints, source
  UTF-16 `ranges` in source `order`, `retained`/`removed` intervals, `membership`
  and `outputBlocks` links.
  Shared output links describe merges; multiple links describe splits.
- `lifted`: links from the existing concealed-text entry index and reason to
  source ranges; `pendingOpacity`: element locators and affected block IDs;
  `unsupportedColours`: locators, consulted properties, bounded raw values and
  `oklch`, `display-p3` or `other` syntax, including capability-probe encounters.
- `census`, `populations`, `limits`, `status`, `limit`, `provenance`,
  `liftedTextTruncated`, `observedAt` and slot `projections`.
- `additions`: generated title, recovered lead and page-fact counts, separate
  from extraction membership. Optional `titleCredit: true` means a subtitle,
  author or date was inserted below the heading. Optional `productDetails: true`
  means offer details or model links were added before conversion. These flags
  describe recovery steps. Generated labels do not identify verbatim source
  ranges, and a missing flag says nothing about completeness.
  `plannerProtection` warns that consumers can still
  receive concealed text.

`source-locator.v1` uses all-node child indexes from the document root (including
doctype/comments), explicit `template`/open-`shadow` steps and separate `slot`
projection steps preserving the assigned node's source location. The block
vocabulary matches the detector; nested blocks interrupt direct-content
segments. IDs combine the owning block locator and first text-node range start.
Equal-text siblings have distinct IDs; unchanged source trees reproduce them.
Fingerprints validate carrier text; they are not cryptographic identities.

Membership describes the selected extraction HTML, before Markdown rendering.
It is `retained`, `removed`, `partial` or `unmatched`; it is never inferred by
searching for equal strings. Trial-only inert attributes carry provenance
through existing cloning/serialization, with explicit code-text transfer;
attributes are removed before conversion and custom extraction. Transfers cover
Readability's paragraph/ancestor replacements and the existing upper-deck HTML
round trip; that round trip uses two charged inert passes, reserving capacity
for extraction and final cleanup. Custom output
and unverifiable transformations are `unmatched`, even if text is identical.

Admission stops at 100,000 source nodes, depth 256, 500,000 source UTF-16 units
or 500,000 serialized diagnostic characters (JSON escaping charged before
allocation). Provenance permits eight inert passes, each bounded by 100,000
nodes/depth 256, and 256 source-range references per output block. Lifted
identities, pending elements and colour encounters each have an independent
100-entry cap; raw colours have a 2,048-unit cap. Existing lifted-text caps stay
2,048 units/block, 16,384 total and 100 entries. Exhaustion reports
`incomplete`; unknown omitted source populations stay `"unknown"`.

Detection-off diagnostics report `disabled`/`not-checked`; static input reports
`static-only` when detection is requested. Neither establishes computed-style
or visual coverage. Trial observations remain untrusted and separate from
Markdown and model inputs. Treat incomplete observations as unknown.

## Limits

- **Extraction can still be wrong without saying so.** The main-content fallback
  and its warning catch a small share of the page, a kept site menu and lost
  sections, not every wrong choice. If Readability picks the wrong part of a page
  and that part is large, nothing flags it. No closing line doesn't mean nothing
  was lost. A short post among long replies can be dropped: a Mastodon status lost
  the post itself, and its cause isn't known yet.
- **Answers hidden on an ordinary article can be lost.** Collapsed FAQ answers are
  kept by the main-content fallback only; Readability removes hidden text.
- **Bylines and dates can be missing from the Markdown.** When adding a missing
  headline, readable capture can restore credits from a matching title block.
  Check `metadata.author` and `metadata.published` for other available credits.
- **Product details depend on the visible markup.** Readable capture can restore
  model links and labeled offer details from a single product page. Ambiguous
  prices, dynamic selections and related offers can be omitted. Verify the
  selected configuration and stock on the original page.
- **Grouped table headers can flatten into one row.** For supported two-row
  headers in a `thead`, each column keeps its group and individual label.
  When column labels change partway through a rectangular table, a new
  Markdown table starts if each data cell explicitly identifies its row
  and column through `headers`. This supports groups with an empty first
  cell above the row labels. Ambiguous groups retain the original rows.
  Check the source spans before interpreting a measurement. Numeric
  punctuation stays as written.
- **Math support is selective.** Simple numeric superscripts and subscripts use
  Unicode. Recognized stacked fractions use parentheses and a slash. Isolated
  TeX can use display delimiters, which require a math-aware Markdown viewer.
  Supported MathML annotations and LaTeXML display formulas can supply
  single-line TeX as inline code. Simple MathML fractions and recognized
  inline `\(...\)` expressions also use code spans for copying.
  The source annotation may differ from the visible expression. Treat it as
  untrusted page content. Complex notation without a usable annotation may
  still lose grouping or fraction structure.
- **A date below a title can be ambiguous.** A visible localized timestamp
  may appear under a recovered heading without setting `metadata.published`.
  The page may be reporting a revision date.
- **Some legacy markup loses paragraph breaks.** Readability can drop runs of
  `<br>` between inline elements in old HTML. The text survives; a paragraph
  break may not.
- **A capture is a snapshot.** It reads the DOM as it is at call time, and it
  can't tell whether the page has finished rendering. A page read too early looks
  like a normal, short result. To wait, re-capture until `stats.pageTextChars`
  settles.
- **Captures hold whatever is in the DOM,** including text that other extensions
  add. Use `sanitize.extraStripSelectors` for what you know about.
- **Hidden content stays where only CSS hides it.** The pipeline reads the static
  DOM. The `hidden` attribute and inline `display: none` are understood; a tab
  panel hidden by a stylesheet alone is kept unless its group names the selected
  one. Tabs marked with neither `role` nor `aria-role` and hidden with
  `class="hidden"` can be lost, with no closing line.
- **`removeHiddenText` preserves character boundaries.** Unpaired UTF-16
  surrogates become U+FFFD so removing a run cannot join two halves into
  a new character. Zero-width spaces, bidi
  controls and look-alike spaces pass through. It also removes runs that are
  legitimate in some scripts: ideographic variation selectors in CJK names and
  the Mongolian free variation selectors. The standalone `removeHiddenText()`
  helper marks those runs with `sequence` set to `"ideographic"` or
  `"mongolian"` when a single selector follows its matching base character.
- **Iframes and closed shadow roots are not captured.**
- **Text that spells out HTML stays literal.** `&lt;img onerror=…&gt;` in page
  text comes out as `<img onerror=…>`. Sanitize the Markdown before rendering it
  as HTML.
