import { pageToMarkdown, type PageMarkdownResult } from "page-markdown";

// Call capturePage(document) after the desired content has rendered.
export function capturePage(page: Document): PageMarkdownResult {
  return pageToMarkdown(page, { includeFullPage: true });
}

// "full" applies to the supplied subtree. It preserves short selections
// without trying to classify them as articles. Metadata describes the page.
export function captureSelection(element: Element): PageMarkdownResult {
  return pageToMarkdown(element, { extract: "full" });
}
