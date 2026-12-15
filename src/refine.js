import { DOM_QUERY_SELECTOR, DOM_QUERY_SELECTOR_ALL, DOM_TEXT_CONTENT } from "./dom.js";
// Corrections after extraction, using the standardized clone and the page's
// metadata: restore a lead paragraph the extractor dropped, and choose a clean
// title heading.

const MIN_LEAD_CHARS = 40;
const MATCH_CHARS = 60;
const SEPARATORS = [" | ", " – ", " — ", " - ", " · ", " :: ", " » "];

/** Lowercase, collapse whitespace, drop a trailing ellipsis. */
function norm(text) {
  return String(text || "").replace(/\s+/g, " ").replace(/(\.\.\.|…)\s*$/, "").trim().toLowerCase();
}

/** The text of serialized HTML: tags to spaces, the entities serializers write decoded. */
export function htmlText(html) {
  return String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

// Tags became spaces in htmlText, so "<a>Foo</a>, the" reads "Foo , the".
const withoutSpaces = (text) => text.replace(/\s+/g, "");

function startsAlike(a, b) {
  const n = Math.min(MATCH_CHARS, a.length, b.length);
  return n >= MIN_LEAD_CHARS && a.slice(0, n) === b.slice(0, n);
}

// A headingless introduction can lose its adjacent example along with the
// summary. Restore only the code block, never the wrapper's controls.
function leadExample(p, extracted, hidden) {
  const section = p.parentElement;
  if (section?.localName !== "section" || section.firstElementChild !== p || section.children.length !== 2
    || !section.closest("main, article, [role=main]")) return "";
  const sibling = p.nextElementSibling;
  const pre = sibling.matches("div.code-example") ? sibling.lastElementChild : sibling;
  const code = pre?.firstElementChild;
  if (pre?.localName !== "pre" || pre.children.length !== 1 || code.localName !== "code" || code.children.length
    || code.closest("nav, aside, footer, [aria-hidden=true]")) return "";
  for (let el = code; el; el = el.parentElement) if (hidden(el)) return "";
  const sample = withoutSpaces(norm(code[DOM_TEXT_CONTENT]));
  return sample && !extracted.includes(sample) ? pre.outerHTML + "\n" : "";
}

/**
 * Many sites state their summary as both the meta description and the first
 * paragraph. Extractors can drop that paragraph when it sits in a section
 * without a heading (MDN). If the description matches a paragraph in the page
 * that the extracted HTML lacks, put that paragraph first.
 *
 * @param {string} html extracted HTML
 * @param {Document} doc standardized clone
 * @param {string} description meta description
 * @returns {{ html: string, recovered: boolean }}
 */
export function recoverLeadParagraph(html, doc, description) {
  return recoverIntroduction(html, doc, description);
}

export function recoverIntroduction(html, doc, description, hidden) {
  const lead = norm(description);
  if (lead.length < MIN_LEAD_CHARS) return { html, recovered: false };
  const extracted = withoutSpaces(norm(htmlText(html)));
  const paragraphs = Array.from(doc[DOM_QUERY_SELECTOR_ALL]?.("p") || []).slice(0, 300);
  for (const p of paragraphs) {
    const text = norm(p[DOM_TEXT_CONTENT]);
    if (text.length < MIN_LEAD_CHARS || !startsAlike(text, lead)) continue;
    if (extracted.includes(withoutSpaces(text.slice(0, 80)))) return { html, recovered: false };
    const example = hidden ? leadExample(p, extracted, hidden) : "";
    return { html: `${p.outerHTML}\n${example}${html}`, recovered: true };
  }
  return { html, recovered: false };
}

function cleanHeading(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .replace(/\s*[¶#§]\s*$/, "")
    .trim();
}

function firstHeading(doc) {
  const scoped = doc[DOM_QUERY_SELECTOR]?.("main h1, article h1, [role='main'] h1");
  return cleanHeading((scoped || doc[DOM_QUERY_SELECTOR]?.("h1"))?.[DOM_TEXT_CONTENT]);
}

// Readability can demote the H1 and discard the real first H2 as a
// near-duplicate of the document title. Require the same opening prose
// immediately after that heading before using its plain-text label.
export function openingSection(doc, headline, html, hidden) {
  const title = doc[DOM_QUERY_SELECTOR]("main h1, article h1, [role='main'] h1");
  if (!title || cleanHeading(title[DOM_TEXT_CONTENT]) !== headline) return "";
  const heading = title.parentElement[DOM_QUERY_SELECTOR]("h2");
  if (!heading || heading.parentElement !== title.parentElement || heading.firstElementChild) return "";
  const paragraph = heading.nextElementSibling;
  if (paragraph?.nodeName !== "P" || heading.closest("[aria-hidden=true], nav, aside, footer")) return "";
  if (title.parentElement[DOM_QUERY_SELECTOR]("h1, h2") !== title) return "";
  for (let el = heading; el; el = el.parentElement) if (hidden(el)) return "";
  const label = cleanHeading(heading[DOM_TEXT_CONTENT]);
  if (!label || label === headline || label.length > 200) return "";
  const opening = withoutSpaces(norm(htmlText(html.slice(0, 4096))));
  const prefix = withoutSpaces(norm(headline));
  return opening.startsWith(prefix) && startsAlike(opening.slice(prefix.length), withoutSpaces(norm(paragraph[DOM_TEXT_CONTENT])))
    ? label : "";
}

// Drops site-name segments at either end: "Page | Site", "Site - Page".
function stripSiteSuffix(title, siteName) {
  let result = String(title || "").trim();
  const site = norm(siteName);
  if (!site) return result;
  const isSite = (segment) => {
    const value = norm(segment);
    return Boolean(value) && (value.includes(site) || site.includes(value));
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const separator of SEPARATORS) {
      const last = result.lastIndexOf(separator);
      if (last > 0 && isSite(result.slice(last + separator.length))) {
        result = result.slice(0, last).trim();
        changed = true;
      }
      const first = result.indexOf(separator);
      if (first > 0 && isSite(result.slice(0, first))) {
        result = result.slice(first + separator.length).trim();
        changed = true;
      }
    }
  }
  return result;
}

/**
 * The heading for the capture: the page's own H1 when the document title or
 * og:title contains it (and it is not just the site name); otherwise og:title;
 * otherwise the title without a trailing site-name segment.
 *
 * @param {Document} doc standardized clone
 * @param {{ documentTitle?: string, title?: string, siteName?: string, extractedTitle?: string }} [meta]
 */
export function chooseHeadline(doc, meta = {}) {
  const h1 = firstHeading(doc);
  // A book's menu can own the only H1. Require the title to name both
  // chapter and book before taking the chapter's opening H2 instead.
  if (h1 && doc[DOM_QUERY_SELECTOR]?.("h1.menu-title")) {
    const chapter = cleanHeading(doc[DOM_QUERY_SELECTOR]?.("#mdbook-content > main > h2:first-child")?.[DOM_TEXT_CONTENT]);
    if (chapter && chapter.length <= 200 && norm(meta.documentTitle) === norm(chapter + " - " + h1)) return chapter;
  }
  const titles = [meta.documentTitle, meta.title, meta.extractedTitle].map(norm).filter(Boolean);
  const site = norm(meta.siteName);
  if (h1 && h1.length <= 200 && norm(h1) !== site) {
    if (titles.some((t) => t.includes(norm(h1)))) return h1;
    // An H1 with a badge after its title: "Tabs Since v1.0.0" in "Overview | Tabs | Site".
    const segment = titles.flatMap((t) => t.split(/\s(?:[|–—·»-]|::)\s/))
      .find((s) => s && s !== site && norm(h1).startsWith(`${s} `));
    if (segment) return h1.slice(0, segment.length);
  }
  const og = String(meta.title || "").trim();
  // Some sites give every page the same og:title, the site's own name.
  if (og && og !== String(meta.documentTitle || "").trim() && norm(og) !== site) return stripSiteSuffix(og, meta.siteName);
  return stripSiteSuffix(meta.extractedTitle || meta.documentTitle || og, meta.siteName);
}
