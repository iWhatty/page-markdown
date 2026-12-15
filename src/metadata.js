import { DOM_GET_ATTRIBUTE, DOM_QUERY_SELECTOR, DOM_QUERY_SELECTOR_ALL, DOM_TEXT_CONTENT, DOM_DOCUMENT_ELEMENT } from "./dom.js";
import { isHiddenElement } from "./extract.js";
// Page metadata from the original document (read-only): meta tags, JSON-LD,
// canonical link and language. The sanitized clone has no <meta> or scripts.

function clean(value, limit = 500) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, limit);
}

// A reviewer may be the first author-like element Readability encounters.
export function reviewByline(doc, text) {
  if (!text || !doc.querySelector(".productView-product, .product-info, [itemtype$='/Product']")) return false;
  const nodes = doc[DOM_QUERY_SELECTOR_ALL](".productReview-author, .review-author, [itemtype$='/Review'] [itemprop='author']");
  return Array.from(nodes).some(node => clean(node[DOM_TEXT_CONTENT]) === clean(text));
}

function hidden(el) {
  return isHiddenElement(el) || el[DOM_GET_ATTRIBUTE]("aria-hidden") === "true";
}

function visibleLabel(el, limit = 120) {
  if (!el) return "";
  for (let current = el; current; current = current.parentElement) if (hidden(current)) return "";
  if (Array.from(el[DOM_QUERY_SELECTOR_ALL]("[hidden], [style], [aria-hidden]")).some(hidden)) return "";
  const label = clean(el[DOM_TEXT_CONTENT], limit + 1);
  return label.length <= limit ? label : "";
}

// Read only the sanitized title block. Never promote a sidebar profile,
// comment author or arbitrary timestamp into an article credit.
export function visibleAttribution(doc, headline) {
  const titles = Array.from(doc[DOM_QUERY_SELECTOR_ALL]("h1")).filter(el => clean(el[DOM_TEXT_CONTENT]) === headline);
  if (titles.length !== 1 || !visibleLabel(titles[0], 500)) return;
  const title = titles[0];
  // Preserve an unambiguous title timestamp in its original language.
  // A generic date label alone cannot distinguish publication from revision.
  const dates = title.nextElementSibling;
  if (dates?.matches("div.date") && !title.closest("nav, aside, footer, [role='navigation']")) {
    const stamps = dates[DOM_QUERY_SELECTOR_ALL](".timestamp, time");
    const stamp = stamps[0];
    if (stamps.length === 1 && stamp === dates.firstElementChild && stamp.matches("span.timestamp")) {
      const date = visibleLabel(stamp, 60);
      if (/^\p{Nd}{1,2} [\p{L}\p{M}][\p{L}\p{M} ./-]+ \p{Nd}{4}$/u.test(date)) {
        return { author: "", date, published: "", subtitle: "" };
      }
    }
  }
  const header = title.closest("article header");
  if (header) {
    const authors = header[DOM_QUERY_SELECTOR_ALL](".author, [rel~='author'], [itemprop='author']");
    const times = header[DOM_QUERY_SELECTOR_ALL]("time.published[datetime], time[itemprop='datePublished'][datetime]");
    const author = authors.length === 1 ? visibleLabel(authors[0]).replace(/^by\s+/i, "") : "";
    const date = times.length === 1 ? visibleLabel(times[0], 60) : "";
    const published = date ? times[0][DOM_GET_ATTRIBUTE]("datetime") : "";
    if (author) return { author, date, published, subtitle: "" };
    return;
  }

  // Some articles have no header element. Require a date directly after
  // the opening heading and a single explicit author in the next block.
  const stamp = title.nextElementSibling;
  if (title.matches("article > h1:first-child") && stamp?.matches("p.date")) {
    const block = stamp.nextElementSibling;
    const date = visibleLabel(stamp, 40);
    if (!block?.matches("div") || !/^\d{1,2} \p{L}{3,12} \d{4}$/u.test(date)) return;
    const names = block[DOM_QUERY_SELECTOR_ALL]("[rel~='author']");
    const groups = block[DOM_QUERY_SELECTOR_ALL](".author");
    if (names.length !== 1 || groups.length !== 1 || groups[0].parentElement !== block) return;
    const link = names[0];
    if (!link.matches("a[href]") || !groups[0].contains(link) || link.closest("aside, nav, footer, article") !== title.parentElement) return;
    const author = visibleLabel(link);
    if (author) return { author, date, published: date, subtitle: "" };
    return;
  }

  // Printed title pages commonly have an optional subtitle, then a
  // "by <name>" heading and a year. Require the sequence as a whole.
  let line = title.nextElementSibling;
  if (!line?.matches("h2,h3")) return;
  let subtitle = "";
  if (!/^by\s/i.test(visibleLabel(line))) {
    subtitle = visibleLabel(line, 300);
    line = line.nextElementSibling;
  }
  if (!line?.matches("h2,h3") || !line.nextElementSibling?.matches("h2,h3")) return;
  const author = visibleLabel(line).match(/^by\s+(.+)$/i)?.[1];
  const date = visibleLabel(line.nextElementSibling);
  if (author && /^\d{4}$/.test(date)) return { author, date, published: date, subtitle };
}

function meta(doc, selectors) {
  for (const selector of selectors) {
    const value = doc[DOM_QUERY_SELECTOR]?.(selector)?.[DOM_GET_ATTRIBUTE]?.("content");
    if (value && value.trim()) return clean(value);
  }
  return "";
}

function absolute(value, base) {
  const raw = clean(value, 2000);
  if (!raw) return "";
  try {
    return base ? new URL(raw, base).href : raw;
  } catch {
    return raw;
  }
}

function jsonLdNodes(doc) {
  const nodes = [];
  for (const script of Array.from(doc[DOM_QUERY_SELECTOR_ALL]?.('script[type="application/ld+json"]') || [])) {
    try {
      const data = JSON.parse(script[DOM_TEXT_CONTENT] || "");
      const queue = Array.isArray(data) ? [...data] : [data];
      while (queue.length) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        nodes.push(node);
        if (Array.isArray(node["@graph"])) queue.push(...node["@graph"]);
      }
    } catch {
      // Malformed JSON-LD is common; ignore it.
    }
  }
  return nodes;
}

/** @returns {string} */
function nameOf(value) {
  if (!value) return "";
  if (typeof value === "string") return clean(value);
  if (Array.isArray(value)) return value.map(nameOf).filter(Boolean).join(", ");
  return clean(value.name || "");
}

const ARTICLE_TYPES = /Article|BlogPosting|NewsArticle|Report|TechArticle|WebPage|ScholarlyArticle/i;

/**
 * @param {Document} doc the original page document
 * @param {{ url?: string }} [options]
 */
export function collectMetadata(doc, options = {}) {
  const url = options.url || doc.URL || doc.location?.href || "";
  const ld = jsonLdNodes(doc);
  const article = ld.find((node) => ARTICLE_TYPES.test(String(node["@type"] || ""))) || {};
  const canonicalHref = doc[DOM_QUERY_SELECTOR]?.("link[rel='canonical']")?.[DOM_GET_ATTRIBUTE]?.("href") || "";
  let hostname = "";
  try { hostname = url ? new URL(url).hostname : ""; } catch { /* keep empty */ }

  return {
    url,
    canonicalUrl: absolute(canonicalHref, url) || url,
    documentTitle: clean(doc.title || doc[DOM_QUERY_SELECTOR]?.("title")?.[DOM_TEXT_CONTENT] || ""),
    title: meta(doc, ["meta[property='og:title']", "meta[name='twitter:title']"]) || clean(article.headline || "") || clean(doc.title || ""),
    description: meta(doc, ["meta[name='description']", "meta[property='og:description']", "meta[name='twitter:description']"]),
    author: meta(doc, ["meta[name='author']", "meta[property='article:author']", "meta[name='byl']"]) || nameOf(article.author),
    published: meta(doc, ["meta[property='article:published_time']", "meta[name='date']", "meta[itemprop='datePublished']"]) || clean(article.datePublished || ""),
    modified: meta(doc, ["meta[property='article:modified_time']", "meta[itemprop='dateModified']", "meta[name='last-modified']"]) || clean(article.dateModified || ""),
    siteName: meta(doc, ["meta[property='og:site_name']", "meta[name='application-name']"]) || nameOf(article.publisher) || hostname,
    lang: clean(doc[DOM_DOCUMENT_ELEMENT]?.[DOM_GET_ATTRIBUTE]?.("lang") || "", 40),
  };
}
