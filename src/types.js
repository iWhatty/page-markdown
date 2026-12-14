/// <reference lib="dom" preserve="true" />
// Types only: nothing here exists at runtime. `npm run build:types` turns these
// and the JSDoc in the other modules into dist/types, which is what TypeScript
// consumers see.
export {};

/** @typedef {"full"|"no_links"|"text_only"} OutputMode */

/**
 * @typedef {object} SanitizeOptions
 * @property {boolean} [stripScripts]
 * @property {boolean} [stripStyles]
 * @property {boolean} [stripNoscript]
 * @property {boolean} [stripMeta]
 * @property {boolean} [stripLinkTags]
 * @property {boolean} [stripAds]
 * @property {boolean} [detectConcealedText] opt-in computed-style check, default false
 * @property {readonly string[]} [extraStripSelectors] app-specific overlays or widgets to drop, e.g. "[data-app-overlay]"
 * @property {number} [shadowNodeLimit]
 * @property {number} [shadowCharLimit]
 * @property {number} [shadowDepthLimit]
 */

/** @typedef {NonNullable<ConstructorParameters<typeof import("@mozilla/readability").Readability<string>>[1]>} ReadabilityOptions */

/** @typedef {import("./extract.js").Extraction} Extraction */

/** @typedef {import("./extract.js").Extractor} Extractor */

/** @typedef {ReturnType<typeof import("./metadata.js").collectMetadata>} CollectedMetadata */

/**
 * @typedef {object} ExtractedMetadata
 * @property {string} [headline] the heading chosen for the capture
 * @property {string} [extractedTitle] the title the extractor reported
 * @property {string} [byline] the visible title-block byline or the extractor's byline
 */

/** @typedef {CollectedMetadata & ExtractedMetadata} PageMarkdownMetadata */

/**
 * @typedef {object} PageMarkdownExtraction
 * @property {Extraction["method"]} method
 * @property {string} [fallbackReason] why extraction fell back to the full page or the main content
 * @property {true} [leadRecovered] a dropped lead paragraph was restored
 * @property {true} [staticFallbackUsed] a parsed noscript fallback supplied the capture source
 * @property {true} [emptyOutput] primary Markdown was blank after cleanup, before notices
 * @property {number} [pageFacts] how many facts `pageFacts` appended
 */

/** @typedef {"tag"|"variation_selector"|"invisible_operator"|"reserved_tag_plane"} HiddenRunKind */

/**
 * A run as text-sanctifier's findHiddenRuns reports it.
 * @typedef {object} HiddenRun
 * @property {HiddenRunKind} kind
 * @property {number} offset UTF-16 index of the first character
 * @property {number} end UTF-16 index just past the last character
 * @property {number} count code points in the run
 * @property {number} line 1-based line of the first character
 * @property {number} column 1-based column of the first character, in UTF-16 units
 * @property {string} [decoded] tag runs only: the ASCII the tags spell
 * @property {boolean} [decodedTruncated] tag runs only: true when `decoded` stops short of the run
 * @property {"ideographic"|"mongolian"} [sequence] a lone selector after an ideograph or Mongolian letter, still removed
 */

/**
 * @typedef {object} HiddenTextOmission
 * @property {`hidden_${HiddenRunKind}`} kind
 * @property {number} count runs removed from `markdown`
 * @property {number} chars code points in those runs
 * @property {string} note
 */

/**
 * Check `kind` before reading `chars`: hidden Unicode omissions use code points;
 * concealed_text uses UTF-16 units. Other kinds do not have it.
 * @typedef {{ kind: "shadow_content", count: number, note: string }
 *   | { kind: "json_line", count: number, note: string }
 *   | { kind: "inactive_tabs", count: number, note: string }
 *   | { kind: "comments", count: number, note: string }
 *   | { kind: "concealed_text", count: number, chars: number, note: string }
 *   | HiddenTextOmission} PageMarkdownOmission
 */

/** @typedef {ReturnType<typeof import("./standardize.js").standardizeDocument>} StandardizationStats */

/**
 * @typedef {object} PageMarkdownStats
 * @property {OutputMode} mode
 * @property {number} extractedHtmlChars
 * @property {number} convertedChars
 * @property {number} markdownChars
 * @property {number} pageTextChars the page's text at capture time: a capture is a
 *   snapshot of the DOM, so a caller can re-capture until this number settles
 * @property {StandardizationStats} standardization
 */

/**
 * @typedef {object} PageMarkdownResult
 * @property {string} version the package version that made this result
 * @property {ConcealedText[]} concealedText capped captured blocks, raw text in UTF-16 units
 * @property {ConcealmentCheck} concealmentCheck source computed-style capability
 * @property {boolean} concealedTextTruncated true if any block, text or entry cap omitted report text
 * @property {string} markdown
 * @property {PageMarkdownMetadata} metadata
 * @property {PageMarkdownExtraction} extraction
 * @property {PageMarkdownOmission[]} omissions
 * @property {string[]} warnings
 * @property {PageMarkdownStats} stats
 * @property {string} [fullPageMarkdown] present only with `includeFullPage`
 * @property {ReturnType<import('./trial.js').Trial['finish']>} [diagnostics] trial-only observations, excluded from Markdown
 */

/** @typedef {{ label: string, value: string }} PageFact */

/**
 * The one-time probe establishes that the document's view can return every
 * required field and exposed optional field. Afterwards, incomplete means a
 * CONSULTED value was empty or threw; unread irrelevant values are not checked.
 * Computed means no such failure; static-only means no computed-style API;
 * disabled means detection was turned off.
 * @typedef {"computed"|"static-only"|"disabled"|"incomplete"} ConcealmentCheck
 */
/** @typedef {"display_none"|"visibility_hidden"|"opacity_zero"|"font_size_zero"|"clipped"|"transparent_text"|"same_color"} ConcealmentReason */
/** @typedef {{ reason: ConcealmentReason, chars: number, text: string }} ConcealedText */

/** @typedef {{locator: string, start: number, end: number, block: number, order: number}} TrialRange */
/** @typedef {{id: string, locator: string, fingerprint: number, ranges: TrialRange[], membership: "retained"|"removed"|"partial"|"unmatched", retained: TrialRange[], removed: TrialRange[], outputBlocks: string[]}} TrialBlock */
/** @typedef {{recorded: number, omitted: number|"unknown", knownOmitted?: number, status: "complete"|"incomplete"|"not-checked"}} TrialPopulation */
/**
 * Diagnostic observations are untrusted, excluded from Markdown, and never
 * establish visual truth. An unmatched/incomplete observation is unresolved.
 * @typedef {object} TrialDiagnostics
 * @property {"page-markdown.trial.v1"} schema
 * @property {"source-locator.v1"} locatorSchema
 * @property {ConcealmentCheck} detection
 * @property {ConcealmentCheck|"not-checked"} computedStyleCoverage
 * @property {"complete"|"incomplete"} status
 * @property {boolean} liftedTextTruncated existing lifted-text caps exhausted
 * @property {{startedAt: number, finishedAt: number}} observedAt Unix milliseconds; instrumented observations are excluded from conversion timing
 * @property {string|null} limit exhausted diagnostic activity, when known
 * @property {{nodes: number, maxDepth: number, sourceUnits: number, omitted: number|"unknown"}} census
 * @property {TrialBlock[]} blocks
 * @property {{source: string, via: string}[]} projections slot steps retain the assigned node's canonical source location
 * @property {{entry: number, reason: ConcealmentReason, ranges: TrialRange[]}[]} lifted
 * @property {{locator: string, blockIds: string[]}[]} pendingOpacity
 * @property {{locator: string, property: string, raw: string, truncated: boolean, syntax: "oklch"|"display-p3"|"other"}[]} unsupportedColours
 * @property {{blocks: TrialPopulation, lifted: TrialPopulation, pendingOpacity: TrialPopulation, unsupportedColours: TrialPopulation}} populations
 * @property {{sourceNodes: number, sourceDepth: number, sourceUnits: number, diagnosticCharacters: number, exceptionalRecords: number, rawColourUnits: number, inertPasses: number, outputRangeReferences: number, liftedBlockUnits: number, liftedTotalUnits: number, liftedEntries: number}} limits
 * @property {"complete"|"unmatched"} provenance
 * @property {{title: boolean, recoveredLead: boolean, pageFacts: number, titleCredit?: true, productDetails?: true}} additions
 * @property {string} plannerProtection
 */

/**
 * @typedef {string | string[] | ((node: HTMLElement, options: Record<string, unknown>) => boolean)} TurndownFilter
 */

/**
 * Turndown's public methods; Turndown ships no types of its own.
 * @typedef {object} TurndownInstance
 * @property {(input: string | Node) => string} turndown
 * @property {(plugin: TurndownPlugin | TurndownPlugin[]) => TurndownInstance} use
 * @property {(key: string, rule: { filter: TurndownFilter, replacement: (content: string, node: Node, options: Record<string, unknown>) => string }) => TurndownInstance} addRule
 * @property {(filter: TurndownFilter) => TurndownInstance} keep
 * @property {(filter: TurndownFilter) => TurndownInstance} remove
 * @property {(text: string) => string} escape
 */

/** @typedef {(service: TurndownInstance) => void} TurndownPlugin */
