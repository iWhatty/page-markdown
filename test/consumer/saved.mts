import { parseHTML } from "linkedom";
import { pageToMarkdown, type PageMarkdownOptions } from "page-markdown";

// Use the original page URL for relative links. Opt in only if you want
// parsed noscript content when the ordinary sanitized page has no text.
export function captureSaved(html: string, url: string, staticFallback = false) {
  const { document } = parseHTML(html);
  const options: PageMarkdownOptions = { url, extract: "full", staticFallback };
  return pageToMarkdown(document, options);
}
