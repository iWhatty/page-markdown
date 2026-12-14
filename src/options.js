// Validate at the two public conversion entry points, before cloning the DOM
// or creating a trial observer. Do not echo page content or option values.
function requireObject(value, key) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`page-markdown: ${key} must be an object`);
  }
}

function optionalBoolean(value, key) {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(`page-markdown: options.${key} must be true or false`);
  }
}

/** @param {import('./pipeline.js').PageMarkdownOptions} options */
export function validateOptions(options) {
  requireObject(options, 'options');
  const { mode, extract, diagnostics, minExtractChars, minExtractShare } = options;
  if (mode !== undefined && mode !== 'full' && mode !== 'no_links' && mode !== 'text_only') {
    throw new TypeError('page-markdown: options.mode must be "full", "no_links" or "text_only"');
  }
  if (extract !== undefined && extract !== 'full' && extract !== 'readable' && typeof extract !== 'function') {
    throw new TypeError('page-markdown: options.extract must be "readable", "full" or a function');
  }
  if (diagnostics !== undefined && diagnostics !== 'off' && diagnostics !== 'trial') {
    throw new TypeError('page-markdown: options.diagnostics must be "off" or "trial"');
  }
  if (minExtractChars !== undefined && (!Number.isFinite(minExtractChars) || minExtractChars < 0)) {
    throw new RangeError('page-markdown: options.minExtractChars must be a finite number >= 0');
  }
  if (minExtractShare !== undefined && (!Number.isFinite(minExtractShare) || minExtractShare < 0 || minExtractShare > 1)) {
    throw new RangeError('page-markdown: options.minExtractShare must be a number between 0 and 1 inclusive');
  }
  optionalBoolean(options.includeFullPage, 'includeFullPage');
  optionalBoolean(options.includeTitle, 'includeTitle');
  optionalBoolean(options.staticFallback, 'staticFallback');
  optionalBoolean(options.recoverLead, 'recoverLead');
  optionalBoolean(options.pageFacts, 'pageFacts');
  optionalBoolean(options.detectConcealedText, 'detectConcealedText');
  optionalBoolean(options.removeHiddenText, 'removeHiddenText');
  if (options.sanitize !== undefined) {
    requireObject(options.sanitize, 'options.sanitize');
    optionalBoolean(options.sanitize.detectConcealedText, 'sanitize.detectConcealedText');
    for (const key of ['stripScripts', 'stripStyles', 'stripNoscript', 'stripMeta', 'stripLinkTags', 'stripAds']) {
      optionalBoolean(options.sanitize[key], 'sanitize.' + key);
    }
    const selectors = options.sanitize.extraStripSelectors;
    if (selectors !== undefined) {
      if (!Array.isArray(selectors)) {
        throw new TypeError('page-markdown: options.sanitize.extraStripSelectors must be an array of strings');
      }
      for (let i = 0; i < selectors.length; i++) {
        if (typeof selectors[i] !== 'string') {
          throw new TypeError(`page-markdown: options.sanitize.extraStripSelectors[${i}] must be a string`);
        }
      }
    }
  }
  if (options.readability !== undefined) requireObject(options.readability, 'options.readability');
}
