import { DOM_GET_ATTRIBUTE, DOM_SET_ATTRIBUTE, DOM_HAS_ATTRIBUTE, DOM_REMOVE_ATTRIBUTE, DOM_QUERY_SELECTOR, DOM_QUERY_SELECTOR_ALL, DOM_TEXT_CONTENT, DOM_DOCUMENT_ELEMENT, DOM_FIRST_ELEMENT_CHILD, DOM_INNER_HTML } from "./dom.js";
// Stage 3: pick the readable content. Default: Mozilla Readability on a copy
// of the standardized clone, falling back to the whole body when it finds
// nothing or too little, and to the page's main content when it keeps only a
// small share of that (forum threads, product grids), brings the site's menu
// along, or keeps too few of its sections (product pages).
// The class only: skips isProbablyReaderable, which the pipeline does not use.
import Readability from "@mozilla/readability/Readability.js";
import { htmlText } from "./refine.js";

export const DEFAULT_MIN_EXTRACT_CHARS = 100;
export const DEFAULT_MIN_EXTRACT_SHARE = 0.4;
// A small share of a short page may be all there is: don't fall back for less.
const MIN_MISSED_CHARS = 500;
export const PAGE_CHROME = "nav, footer, form, [role='navigation'], [role='banner'], [role='contentinfo'], [role='search']";
const MAIN = "main, [role='main']";
const COMMENTS = "#comments, #disqus_thread, .comments, .commentlist, .comment-list, .comment, [id^='comment-']";
const HIDDEN_STYLE = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)/i;
const TOGGLE = "button, summary, [aria-expanded]";
// Shorter hidden text beside a button is a status message ("Added"), not an answer.
const MIN_ANSWER_CHARS = 40;
const MENU_SAMPLE_CHARS = 30;
// Fewer h2s than this, and a page has no sections to lose.
const MIN_SECTIONS = 3;
const SECTION_SHARE_FACTOR = 1.5;

// As far as a clone can tell, with no stylesheets. Not aria-hidden: shops put
// the price people see in it, beside a longer one for screen readers.
export function isHiddenElement(el) {
  return el[DOM_HAS_ATTRIBUTE]("hidden") || HIDDEN_STYLE.test(el[DOM_GET_ATTRIBUTE]("style") || "");
}

// Some guides are an index of steps. Keep only the descriptive list, not
// surrounding menus, pagers, breadcrumbs or same-page tables of contents.
function guidanceList(nav) {
  if (!nav.matches("nav, [role='navigation']") || !nav[DOM_QUERY_SELECTOR]("h2, h3")) return;
  const list = Array.from(nav.children).find(child => child.localName === "dl");
  if (!list || isHiddenElement(nav) || nav[DOM_GET_ATTRIBUTE]("aria-hidden") === "true") return;
  const rows = Array.from(list.children);
  if (rows.length >= 4 && rows.length % 2 === 0 && rows.every((row, i) => i % 2
    ? row.localName === "dd" && row[DOM_TEXT_CONTENT].trim().length >= 20
    : row.localName === "dt" && row[DOM_QUERY_SELECTOR]("a[href]:not([href^='#']):not([href=''])"))) return list;
}

function textLength(html = "") {
  // Count UTF-16 units without constructing tag-stripped and normalized
  // copies. A tag or whitespace run separates words, even across siblings.
  const source = String(html);
  const whitespace = /\s/;
  let count = 0, separator = false, noClosingTag = false;
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 60 && !noClosingTag) {
      const end = source.indexOf(">", i + 1);
      if (end >= 0) {
        i = end;
        separator = true;
        continue;
      }
      // An unterminated tail is literal. Avoid rescanning it for each '<'.
      noClosingTag = true;
    }
    if (whitespace.test(source[i])) separator = true;
    else {
      count += separator && count ? 2 : 1;
      separator = false;
    }
  }
  return count;
}

// A covered article need not serialize the fallback just to measure it.
// Bound HTML text by counting every UTF-16 unit, the longest standard HTML
// escape (&nbsp;), and one possible separator per run. If the bound is
// inconclusive, use the original serialized comparison without guessing.
function coveredSource(root, kept, share) {
  const escapes = /[&<>\u00a0]/g;
  let count = 0;
  // Named controls on forms can shadow properties used for traversal.
  let node = root.localName === "form" || typeof root.localName !== "string" ? null : root.firstChild;
  while (node) {
    if (node.nodeType === 3) {
      const text = node.nodeValue;
      count += text.length + 1;
      while (escapes.test(text)) count += 5;
    } else if (node.nodeType === 1) {
      if (node.localName === "form" || typeof node.localName !== "string") break;
      // A literal '>' inside a quoted attribute can end textLength's tag
      // early. Bound that entire subtree, including any exposed markup.
      let opaque = node.localName === "template";
      const attrs = node.attributes;
      for (let i = 0; !opaque && i < attrs.length; i++) {
        opaque = attrs[i].value.includes(">") || attrs[i].name.includes(">");
      }
      if (opaque) count += node.outerHTML.length + 1;
      else if (node.firstChild) {
        node = node.firstChild;
        continue;
      }
    } else if (node.nodeType === 8) count += node.nodeValue.length + 8;
    else break;
    if (count * share * SECTION_SHARE_FACTOR > kept) break;
    while (node !== root && !node.nextSibling) node = node.parentNode;
    if (node === root) return true;
    node = node.nextSibling;
  }
  return kept >= textLength(root[DOM_INNER_HTML]) * share * SECTION_SHARE_FACTOR;
}

function bodyHtml(doc, trial) {
  if (trial) trial.select(doc.body || doc[DOM_DOCUMENT_ELEMENT]);
  return (doc.body || doc[DOM_DOCUMENT_ELEMENT])?.[DOM_INNER_HTML] || "";
}

// An accordion's answer, hidden until its button is pressed: FAQs on shop pages.
export function isCollapsedAnswer(el) {
  return Boolean(el.previousElementSibling?.matches(TOGGLE)) && (el[DOM_TEXT_CONTENT] || "").trim().length >= MIN_ANSWER_CHARS;
}

// <main> or else the body, without navigation, other page chrome or anything
// hidden, except code behind a "Show code" toggle and collapsed answers. A header
// inside <main> usually belongs to the content; one in the body doesn't.
function mainContentRoot(doc, main) {
  const root = (main || doc.body || doc[DOM_DOCUMENT_ELEMENT]).cloneNode(true);
  for (const el of Array.from(root[DOM_QUERY_SELECTOR_ALL](`${PAGE_CHROME}, aside, template, [role='complementary']${main ? "" : ", header"}`))) {
    const guide = main && guidanceList(el);
    if (guide) el.replaceWith(guide);
    else el.remove();
  }
  for (const el of Array.from(root[DOM_QUERY_SELECTOR_ALL]("[hidden], [style]"))) {
    if (isHiddenElement(el) && !el[DOM_QUERY_SELECTOR]("pre") && !isCollapsedAnswer(el)) el.remove();
  }
  for (const link of Array.from(root[DOM_QUERY_SELECTOR_ALL]("a[href^='#']"))) {
    if (/^\s*skip\b/i.test(link[DOM_TEXT_CONTENT] || "")) link.remove();
  }
  return removeSkippableBoxes(root);
}

const withoutSpaces = (text) => text.replace(/\s+/g, "");

// Embedded posts and media sit in a skippable box too, and are part of the text.
const SKIP_KEPT = "blockquote, iframe, video, audio, pre, table, h1";
const MAX_END_MARKER_CHARS = 60;
const MAX_SKIPPED_SHARE = 0.25;

// A trailing list of history cards can attach other products' prices to
// the current article. Require both an explicit label and linked thumbnails
// with linked titles. A price list or a choice of variants must stay.
const HISTORY_LABEL = /^(?:(?:products|items) you recently viewed|recently viewed(?: products| items)?)$/i;
function removeHistoryCards(root) {
  for (const list of root[DOM_QUERY_SELECTOR_ALL]("article > ul:last-child")) {
    const heading = list.previousElementSibling;
    if (!heading?.previousElementSibling || !heading.matches("h2, h3") || !HISTORY_LABEL.test(heading[DOM_TEXT_CONTENT].trim())) continue;
    const cards = Array.from(list.children);
    if (cards.length < 2 || !cards.every(card => card.matches("li") && card[DOM_QUERY_SELECTOR]("a[href] img")
      && card[DOM_QUERY_SELECTOR]("h3 a[href], h4 a[href]"))) continue;
    heading.remove();
    list.remove();
  }
}

// "Skip Most read and continue reading": a box that opens with a link to the end
// marker it closes with. The page itself says it interrupts the text (BBC's
// most-read and podcast boxes), in whatever language.
function removeSkippableBoxes(root) {
  removeHistoryCards(root);
  const links = Array.from(root[DOM_QUERY_SELECTOR_ALL]("a[href^='#']"));
  if (!links.length) return root;
  const size = (el) => withoutSpaces(el[DOM_TEXT_CONTENT] || "");
  // One pass for the targets, and each box's text read once: a long article has
  // thousands of footnote links, all inside the same few boxes.
  const ends = new Map();
  for (const el of Array.from(root[DOM_QUERY_SELECTOR_ALL]("[id]"))) {
    if (!ends.has(el[DOM_GET_ATTRIBUTE]("id"))) ends.set(el[DOM_GET_ATTRIBUTE]("id"), el);
  }
  let texts = new Map();
  let total = -1;
  for (const link of links) {
    const id = link[DOM_GET_ATTRIBUTE]("href").slice(1);
    const end = id && ends.get(id);
    if (!end || end.contains(link) || !root.contains(link) || !root.contains(end)) continue;
    // A skip link can also jump over a sibling chapter menu directly to
    // the current section. Leave ordinary links and instructional lists alone.
    const menu = link.nextElementSibling;
    // Keep site-level navigation visible to the main-content fallback check.
    if (menu?.nextElementSibling === end && link.closest(MAIN)
      && menu.matches("nav, [role='navigation']")
      && /^\s*skip\b/i.test(link[DOM_TEXT_CONTENT]) && menu[DOM_QUERY_SELECTOR_ALL]("li a[href]").length >= 2
      && !menu[DOM_QUERY_SELECTOR](SKIP_KEPT + ", p, form")) {
      menu.remove();
      link.remove();
      continue;
    }
    const label = size(link);
    const marker = size(end);
    if (!label || !marker || marker.length > MAX_END_MARKER_CHARS) continue;
    let box = link.parentElement;
    while (box && box !== root && !box.contains(end)) box = box.parentElement;
    if (!box || box === root || box.matches("main, article, body")) continue;
    if (!texts.has(box)) texts.set(box, size(box));
    const text = texts.get(box);
    if (text.length <= label.length + marker.length || !text.startsWith(label) || !text.endsWith(marker)) continue;
    if (total < 0) total = size(root).length;
    if (text.length <= total * MAX_SKIPPED_SHARE && !box[DOM_QUERY_SELECTOR](SKIP_KEPT)) {
      box.remove();
      texts = new Map();
    }
  }
  return root;
}

// Bound the generated list depth even when every reply links to its predecessor.
const MAX_REPLY_LEVELS = 16;

// Some discussion boards lay out the opening post and replies as sibling
// tables. Readability may pick just the opening. Require a dominant set of
// individually addressable replies with links to peers outside the prose.
// An article followed by a comment widget is not enough evidence.
function linkedDiscussion(root, kept, keptText, share) {
  if (!share || root.localName !== "body") return null;
  const replies = Array.from(root[DOM_QUERY_SELECTOR_ALL]("tr[id] .comment"));
  if (replies.length < 3 || root[DOM_QUERY_SELECTOR]("article, [role='article']")) return null;
  const rows = replies.map(reply => reply.closest("tr[id]"));
  const table = rows[0].closest("table");
  if (!table || rows.some(row => row.closest("table") !== table)) return null;
  let topic = table.previousElementSibling;
  while (topic?.localName === "br") topic = topic.previousElementSibling;
  if (topic?.localName !== "table" || topic[DOM_QUERY_SELECTOR]("th") || table[DOM_QUERY_SELECTOR]("th")) return null;
  // Don't replace a separate article just because there are tables below it.
  const middle = keptText.length >> 1;
  const sample = keptText.slice(middle, middle + 60);
  if (!sample) return null;
  const ids = new Set(rows.map(row => row.id));
  if (ids.has("") || ids.size !== rows.length) return null;
  const chars = replies.reduce((sum, reply) => sum + reply[DOM_TEXT_CONTENT].trim().length, 0);
  const openingOnly = chars - kept >= MIN_MISSED_CHARS && kept < chars * share &&
    withoutSpaces(topic[DOM_TEXT_CONTENT]).includes(sample);
  // Readability sometimes selects the layout grid itself, dropping bylines
  // and links. Only rebuild it when the retained text belongs to the replies.
  if (!openingOnly && (chars < MIN_MISSED_CHARS || !withoutSpaces(table[DOM_TEXT_CONTENT]).includes(sample))) return null;
  let linked = 0;
  const parents = rows.map((row, i) => {
    const controls = Array.from(row[DOM_QUERY_SELECTOR_ALL]("a[href^='#']"))
      .filter(a => !replies[i].contains(a));
    if (controls.some(a => {
      const id = a[DOM_GET_ATTRIBUTE]("href").slice(1);
      return id !== row.id && ids.has(id);
    })) linked++;
    const parent = controls.filter(a => /^parent$/i.test((a[DOM_GET_ATTRIBUTE]("aria-label") || a[DOM_TEXT_CONTENT]).trim()));
    return parent.length === 1 ? parent[0][DOM_GET_ATTRIBUTE]("href").slice(1) : "";
  });
  if (linked * 2 < rows.length) return null;
  // Never infer a parent from spacing, navigation order or a link in prose.
  // A valid parent must precede the reply and still be an open ancestor.
  const stack = [];
  const depths = parents.map((id, i) => {
    const depth = stack.indexOf(id) + 1;
    stack.length = depth < MAX_REPLY_LEVELS ? depth : 0;
    stack.push(rows[i].id);
    return stack.length - 1;
  });
  const nested = depths.some(Boolean);
  if (!openingOnly && !nested) return null;

  // Move existing nodes on the sanitized copy to keep source attribution.
  // Preserve the byline link but leave layout spacers and reply controls out.
  const thread = root.ownerDocument.createElement("div");
  thread.appendChild(topic);
  const lists = nested ? [thread.appendChild(root.ownerDocument.createElement("ul"))] : [];
  for (const [i, reply] of replies.entries()) {
    let target = thread;
    if (nested) {
      const depth = depths[i];
      if (depth === lists.length) {
        lists.push(lists[depth - 1].lastElementChild.appendChild(root.ownerDocument.createElement("ul")));
      }
      lists.length = depth + 1;
      target = lists[depth].appendChild(root.ownerDocument.createElement("li"));
    }
    const byline = reply.closest("td")?.[DOM_QUERY_SELECTOR]("a[href]:not([href^='#'])");
    if (byline && !reply.contains(byline) && byline[DOM_TEXT_CONTENT].trim()) target.appendChild(byline);
    target.appendChild(reply);
  }
  return { thread, fallbackReason: openingOnly ? "extracted_small_share_of_page" : "extracted_partial_discussion" };
}

// An article above its comments, where Readability kept the article: what's left
// without them. null for a thread, where what Readability kept is itself a comment.
function articleWithoutComments(root, articleHtml) {
  const comments = Array.from(root[DOM_QUERY_SELECTOR_ALL](COMMENTS));
  if (!comments.length) return null;
  const kept = withoutSpaces(htmlText(articleHtml));
  const sample = kept.slice(kept.length >> 1, (kept.length >> 1) + 60);
  if (comments.some((el) => withoutSpaces(el[DOM_TEXT_CONTENT] || "").includes(sample))) return null;
  for (const el of comments) el.remove();
  return root;
}

// Readability chose a container above <main>, and the site's menu came with it.
function keptSiteMenu(doc, main, getKept) {
  if (!main) return false;
  const menus = Array.from(doc[DOM_QUERY_SELECTOR_ALL]("nav, [role='navigation']")).filter(nav => !main.contains(nav));
  if (!menus.length) return false;
  const kept = getKept();
  const text = withoutSpaces(main[DOM_TEXT_CONTENT] || "");
  if (!kept.includes(text.slice(text.length >> 1, (text.length >> 1) + MENU_SAMPLE_CHARS))) return false;
  return menus.some((nav) => {
    const menu = withoutSpaces(nav[DOM_TEXT_CONTENT] || "").slice(0, MENU_SAMPLE_CHARS);
    return menu.length === MENU_SAMPLE_CHARS && kept.includes(menu);
  });
}

// A heading that is one link names another page, not a section of this one.
function isStoryCardTitle(h2) {
  const text = withoutSpaces(h2[DOM_TEXT_CONTENT] || "");
  return Boolean(h2.closest("a")) || Array.from(h2[DOM_QUERY_SELECTOR_ALL]("a:not([href^='#'])")).some((a) => withoutSpaces(a[DOM_TEXT_CONTENT] || "") === text);
}

function lostMostSections(root, kept) {
  const headings = Array.from(root[DOM_QUERY_SELECTOR_ALL]("h2")).filter((h2) => !isStoryCardTitle(h2)).map((h2) => withoutSpaces(h2[DOM_TEXT_CONTENT] || "")).filter(Boolean);
  return headings.length >= MIN_SECTIONS && headings.filter((heading) => !kept.includes(heading)).length * 2 > headings.length;
}

// One retained grid can mask the loss of another, or of most of its own rows.
// Sample across the grid so even a very long table needs only a bounded
// number of searches. Reuse the normalized article text, without parsing HTML.
function lostDataTable(root, available, html, keptText) {
  const keptTable = /<table[\s>]/i.test(html);
  for (const table of root[DOM_QUERY_SELECTOR_ALL]("table")) {
    if (table.matches("[role='presentation'], [role='none'], [aria-hidden='true']")
      || table[DOM_QUERY_SELECTOR]("table") || table.parentElement?.closest("table")
      || !table[DOM_QUERY_SELECTOR]("tr > th + th")
      || withoutSpaces(table[DOM_TEXT_CONTENT] || "").length < Math.max(MIN_MISSED_CHARS, available / 4)) continue;
    const records = [];
    for (const row of table[DOM_QUERY_SELECTOR_ALL]("tr")) {
      if (row.children.length < 2 || !row[DOM_QUERY_SELECTOR]("td")) continue;
      records.push(row);
      if (!keptTable && records.length >= 3) return true;
    }
    if (records.length < 3) continue;
    const samples = Math.min(records.length, 9);
    let missing = 0;
    for (let i = 0; i < samples; i++) {
      const row = records[Math.floor(i * (records.length - 1) / (samples - 1))];
      const text = withoutSpaces(row[DOM_TEXT_CONTENT] || "");
      if (text && !keptText.includes(text)) missing++;
    }
    if (missing >= 3 && missing * 2 >= samples) return true;
  }
  return false;
}

// Layout utilities, which say nothing about content: Tailwind's scroll-mt-2 and
// overflow-hidden, md:hidden.
const LAYOUT_CLASS = /^(?:\S+:)?(?:-?scroll-[mp][a-z]?-\S+|overflow(?:-[xy])?-(?:hidden|scroll)|(?<=:)hidden)$/;

// An example about headers can have "header" in its generated section ID.
// A reference list can similarly be mistaken for a related-content widget.
// Require the slug or each reference number to agree with the visible text.
function isTechnicalSection(section, heading) {
  if (section?.localName !== "section" || section[DOM_FIRST_ELEMENT_CHILD] !== heading
    || section.children.length < 2 || section.children.length > 3) return false;
  const id = section[DOM_GET_ATTRIBUTE]("id");
  if (!id || !/header|(?:^|-)related(?:-|$)/i.test(id)) return false;
  if (!section.closest(MAIN + ", article") || isHiddenElement(section)
    || section.closest(PAGE_CHROME + ", aside, [hidden], [aria-hidden='true']")) return false;
  const body = heading.nextElementSibling;
  if (id !== "related") {
    const block = body.localName === "p" ? body.nextElementSibling : body;
    return section.classList.contains("example") && block?.localName === "pre" && !block.nextElementSibling
      && block[DOM_FIRST_ELEMENT_CHILD]?.localName === "code"
      && heading[DOM_TEXT_CONTENT].trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") === id;
  }
  if (body.nextElementSibling || body.localName !== "ul" || body.children.length < 2) return false;
  return Array.from(body.children).every(item => {
    const link = item[DOM_FIRST_ELEMENT_CHILD];
    if (item.localName !== "li" || item.children.length !== 1 || link.localName !== "a"
      || item[DOM_TEXT_CONTENT].trim() !== link[DOM_TEXT_CONTENT].trim()) return false;
    const number = /^([A-Z]+\d+):\s+\S/.exec(link[DOM_TEXT_CONTENT].trim());
    return number && link[DOM_GET_ATTRIBUTE]("href")?.endsWith("/" + number[1]);
  });
}

// Readability scores class and id names, and removes what looks like clutter:
// Docusaurus's heading "anchorTargetHideOnScrollNavbar" matches "scroll", and so
// does the scroll-mt-2 on every code block of Docker's docs.
function withoutMisleadingNames(doc) {
  // mdBook puts shortcut instructions outside the chapter in a CSS popup.
  const help = doc[DOM_QUERY_SELECTOR]("#mdbook-help-container > #mdbook-help-popup");
  if (help && !help.closest(MAIN + ", article") && help[DOM_QUERY_SELECTOR]("kbd")
    && doc[DOM_QUERY_SELECTOR]("#mdbook-content > main")) help.remove();
  // A dense list of annotated references can cause Readability to discard
  // the entire explanatory box between its heading and the next section.
  for (const box of doc[DOM_QUERY_SELECTOR_ALL]("main section > h2:first-child + div:last-child")) {
    const [intro, list, end] = box.children;
    if (box.children.length !== 3 || intro.localName !== "p" || list.localName !== "ul" || end.localName !== "p"
      || !end[DOM_QUERY_SELECTOR]("code") || !list[DOM_QUERY_SELECTOR]("li > a[href] + strong")
      || box.closest(PAGE_CHROME + ", aside, [hidden], [aria-hidden='true']") || isHiddenElement(box)
      || box[DOM_QUERY_SELECTOR]("button, input, form, [role=button]")) continue;
    box.replaceWith(...Array.from(box.childNodes));
  }
  // Readability discards role=alert even on an article's inline warning.
  // Keep labelled prose while leaving dismissible alerts alone.
  for (const alert of doc[DOM_QUERY_SELECTOR_ALL]("article [role='alert']")) {
    if (alert[DOM_FIRST_ELEMENT_CHILD]?.matches("strong, b") && !alert[DOM_QUERY_SELECTOR]("button, input, form, [role='button']")) {
      alert[DOM_REMOVE_ATTRIBUTE]("role");
    }
  }
  // Single-paragraph FAQ and note wrappers can fail Readability's link-density
  // check, losing an exception along with the link explaining it.
  for (const el of Array.from(doc[DOM_QUERY_SELECTOR_ALL]("details div, div[role='note']")).reverse()) {
    const p = el[DOM_FIRST_ELEMENT_CHILD];
    if (p?.localName === "p" && el.children.length === 1 && el[DOM_TEXT_CONTENT].trim() === p[DOM_TEXT_CONTENT].trim()
      && !isHiddenElement(el) && el[DOM_GET_ATTRIBUTE]("aria-hidden") !== "true") el.replaceWith(...Array.from(el.childNodes));
  }
  for (const heading of Array.from(doc[DOM_QUERY_SELECTOR_ALL]("h1, h2, h3, h4, h5, h6"))) {
    if (isTechnicalSection(heading.parentElement, heading)) heading.parentElement[DOM_REMOVE_ATTRIBUTE]("id");
    // Generated specifications use aliases such as "header.fields" around
    // numbered sections. Readability mistakes these IDs for page headers.
    // Limit the change to a single-section wrapper on the extractor copy.
    if (heading[DOM_GET_ATTRIBUTE]("id")?.startsWith("name-")) {
      const section = heading.parentElement;
      const alias = section?.parentElement;
      // Short grammar examples inside a permalink wrapper can fall below
      // Readability's text threshold. Preserve the pre as a direct child.
      if (section?.localName === "section" && section[DOM_FIRST_ELEMENT_CHILD] === heading) {
        const sectionId = section[DOM_GET_ATTRIBUTE]("id");
        const numbered = /^section-\d+(?:\.\d+)*$/.test(sectionId || "");
        for (const wrap of Array.from(section.children)) {
          // Normative notes can be an aside rather than a sidebar. Require
          // both the section's numbering and an explicit paragraph label.
          if (numbered && wrap.localName === "aside" && wrap.children.length === 1) {
            const id = wrap[DOM_GET_ATTRIBUTE]("id");
            const note = wrap[DOM_FIRST_ELEMENT_CHILD];
            const label = note[DOM_FIRST_ELEMENT_CHILD];
            if (id?.startsWith(sectionId + "-") && /^\d+$/.test(id.slice(sectionId.length + 1))
              && note.localName === "p" && note[DOM_GET_ATTRIBUTE]("id") === id + ".1"
              && label?.localName === "strong" && /^note:$/i.test(label[DOM_TEXT_CONTENT].trim())
              && !isHiddenElement(wrap) && wrap[DOM_GET_ATTRIBUTE]("aria-hidden") !== "true") {
              wrap.replaceWith(...Array.from(wrap.childNodes));
            }
          }
          if (wrap.localName !== "div") continue;
          const example = wrap[DOM_FIRST_ELEMENT_CHILD];
          const id = wrap[DOM_GET_ATTRIBUTE]("id");
          // A captioned registry can use "header" in its wrapper ID too.
          if (numbered && wrap.children.length === 1 && example.localName === "table"
            && /header/i.test(id || "") && example[DOM_QUERY_SELECTOR]("caption")
            && example[DOM_QUERY_SELECTOR]("thead th")) {
            wrap[DOM_REMOVE_ATTRIBUTE]("id");
          }
          if (wrap.children.length !== 2) continue;
          const link = example.nextElementSibling;
          if (example.localName === "pre" && /^section-[\d.]+-\d+$/.test(id || "")
            && link.matches("a.pilcrow") && link[DOM_GET_ATTRIBUTE]("href") === "#" + id
            && !isHiddenElement(wrap) && wrap[DOM_GET_ATTRIBUTE]("aria-hidden") !== "true") {
            wrap.replaceWith(...Array.from(wrap.childNodes));
          }
        }
      }
      if (section?.localName === "section" && section[DOM_FIRST_ELEMENT_CHILD] === heading
        && /^section-\d+(?:\.\d+)*$/.test(section[DOM_GET_ATTRIBUTE]("id") || "")
        && alias?.localName === "div" && alias.children.length === 1
        && /header/i.test(alias[DOM_GET_ATTRIBUTE]("id") || "")) {
        alias[DOM_REMOVE_ATTRIBUTE]("id");
      }
    }
    heading[DOM_REMOVE_ATTRIBUTE]("class");
    heading[DOM_REMOVE_ATTRIBUTE]("id");
  }
  const headerStyle = name => name === "sticky-header" || name === "plainrowheaders";
  for (const el of Array.from(doc[DOM_QUERY_SELECTOR_ALL]("[class]"))) {
    const names = String(el[DOM_GET_ATTRIBUTE]("class")).split(/\s+/);
    // These classes describe data-table headers, but Readability treats
    // names containing "header" as page chrome and drops the entire grid.
    const dataTable = el.localName === "table" && names.some(headerStyle)
      && !isHiddenElement(el) && !el.matches("[role='presentation'], [role='none'], [aria-hidden='true']")
      && el[DOM_QUERY_SELECTOR]("tr > th + th") && el[DOM_QUERY_SELECTOR]("tr > td");
    const kept = names.filter((name) => !LAYOUT_CLASS.test(name) && !(dataTable && headerStyle(name)));
    if (kept.length < names.length) el[DOM_SET_ATTRIBUTE]("class", kept.join(" "));
  }
  // Readability removes what's aria-hidden, and icons in table cells usually are.
  for (const icon of Array.from(doc[DOM_QUERY_SELECTOR_ALL]("td svg[aria-hidden], th svg[aria-hidden]"))) icon[DOM_REMOVE_ATTRIBUTE]("aria-hidden");
  if (doc.body) removeSkippableBoxes(doc.body);
  return doc;
}

function copyDocument(doc) {
  const copy = doc.cloneNode(true);
  if (copy && copy.nodeType === 9 && copy[DOM_DOCUMENT_ELEMENT]) return copy;
  // Implementations whose Document.cloneNode is shallow: reparse.
  const Parser = doc.defaultView?.DOMParser || globalThis.DOMParser;
  return new Parser().parseFromString(doc[DOM_DOCUMENT_ELEMENT].outerHTML, "text/html");
}

/**
 * @typedef {{ html: string, method: "readability"|"main_content"|"full_page"|(string & {}), fallbackReason?: string, title?: string,
 *   byline?: string, published?: string, siteName?: string, lang?: string, excerpt?: string, commentsOmitted?: boolean }} Extraction
 */

/**
 * Receives a copy of the standardized document. Returning nothing, empty HTML
 * or too little text falls back to the full page; so does throwing.
 * @typedef {(doc: Document) => Extraction|null|undefined} Extractor
 */

/**
 * @param {Document} doc standardized inert document (not mutated)
 * @param {{ extract?: "readable"|"full"|Extractor,
 *   minExtractChars?: number, minExtractShare?: number, readability?: import("./types.js").ReadabilityOptions,
 *   trial?: import('./trial.js').Trial|null }} [options]
 * @returns {Extraction}
 */
export function extractContent(doc, options = {}) {
  return extract(doc, options, true);
}

// Keep low-level diagnostic detail available to the caller who runs this
// stage directly. A thrown value can have accessors or no string conversion.
function failureReason(error) {
  try {
    const message = typeof error === "string" ? error : Object.getOwnPropertyDescriptor(error, "message")?.value;
    if (typeof message === "string" && message) return `extractor_error: ${message}`;
  } catch {
    // A proxy can reject inspection. Still use the ordinary fallback.
  }
  return "extractor_error";
}

// Never copy exception messages into a capture. They can include page text,
// local file paths or application state that is unrelated to the article.
/** @type {typeof extractContent} */
export function extractForCapture(doc, options = {}) {
  return extract(doc, options, false);
}

/**
 * @param {Document} doc
 * @param {NonNullable<Parameters<typeof extractContent>[1]>} options
 * @param {boolean} includeErrorDetail
 * @returns {Extraction}
 */
function extract(doc, options, includeErrorDetail) {
  const mode = options.extract ?? "readable";
  const full = () => ({ html: bodyHtml(doc, options.trial), method: "full_page" });

  if (mode === "full") return full();

  const minChars = options.minExtractChars ?? DEFAULT_MIN_EXTRACT_CHARS;
  let result = null;
  let failure = "";
  try {
    if (typeof mode === "function") {
      const copy = copyDocument(doc);
      if (options.trial) options.trial.clean(copy);
      result = mode(copy);
    } else {
      const readability = { keepClasses: true, ...options.readability };
      if (options.trial) {
        const trial = options.trial;
        const serialize = readability.serializer;
        readability.serializer = el => {
          trial.select(el);
          return serialize ? serialize(el) : /** @type {Element} */ (el)[DOM_INNER_HTML];
        };
      }
      const Reader = options.trial ? options.trial.Reader : Readability;
      const article = new Reader(withoutMisleadingNames(copyDocument(doc)), readability).parse();
      result = article && {
        html: article.content || "",
        method: "readability",
        title: article.title || "",
        byline: article.byline || "",
        published: article.publishedTime || "",
        siteName: article.siteName || "",
        lang: article.lang || "",
        excerpt: article.excerpt || "",
      };
    }
  } catch (error) {
    failure = includeErrorDetail ? failureReason(error) : "extractor_error";
  }

  // Too little from the default extractor: the page's own <main>, if it marks
  // one and it holds enough, beats a full page that opens with site navigation.
  const tooLittle = (fallbackReason, title) => {
    const main = typeof mode !== "function" && doc[DOM_QUERY_SELECTOR](MAIN);
    if (main) {
      const root = mainContentRoot(doc, main);
      if (options.trial) options.trial.select(root);
      const html = root[DOM_INNER_HTML] || "";
      if (textLength(html) >= minChars) {
        return { html, method: "main_content", fallbackReason, title };
      }
    }
    return { ...full(), fallbackReason, ...(title === undefined ? {} : { title }) };
  };

  if (!result?.html) return tooLittle(failure || "extractor_found_nothing");
  const kept = textLength(result.html);
  if (kept < minChars) return tooLittle("extracted_text_below_minimum", result.title);
  if (result.method === "readability") {
    const share = options.minExtractShare ?? DEFAULT_MIN_EXTRACT_SHARE;
    // Covered articles without external menus need only the length.
    let keptText;
    const getKept = () => keptText ??= withoutSpaces(htmlText(result.html));
    // Serialize and measure each candidate once, including long forum threads.
    const missing = (el, available) => {
      if (kept < available * share && available - kept >= MIN_MISSED_CHARS) {
        return "extracted_small_share_of_page";
      }
      if (kept < available * share * SECTION_SHARE_FACTOR) {
        if (lostMostSections(el, getKept())) return "extracted_few_sections_of_page";
        if (available - kept >= MIN_MISSED_CHARS && lostDataTable(el, available, result.html, getKept())) {
          return "extracted_missing_data_table";
        }
      }
      return "";
    };
    const main = doc[DOM_QUERY_SELECTOR](MAIN);
    const siteMenu = keptSiteMenu(doc, main, getKept);
    // The fallback only removes content. Its unpruned HTML is therefore
    // an upper bound for both share tests. Use the same serialized length
    // (including entities) as the fallback, not textContent. Site menus
    // and linked discussions can still override a well-covered article.
    if (!siteMenu && !options.trial && typeof mode !== "function") {
      const source = main || doc.body || doc[DOM_DOCUMENT_ELEMENT];
      if ((!share || source.localName !== "body" || !source[DOM_QUERY_SELECTOR]("tr[id] .comment"))
        && (!share || coveredSource(source, kept, share))) return result;
    }
    const root = mainContentRoot(doc, main);
    const discussion = typeof mode === "function" ? null : linkedDiscussion(root, kept, getKept(), share);
    if (discussion) {
      const { thread, fallbackReason } = discussion;
      if (options.trial) options.trial.select(thread);
      return { ...result, html: thread[DOM_INNER_HTML], method: "main_content", fallbackReason };
    }
    // Trial selection removes source markers before measuring or returning HTML.
    if (options.trial) options.trial.select(root);
    const html = root[DOM_INNER_HTML] || "";
    const available = textLength(html);
    const reason = siteMenu && available >= minChars
      ? "extracted_site_menu" : missing(root, available);
    if (reason) {
      const article = reason === "extracted_site_menu" ? null : articleWithoutComments(root, result.html);
      if (article && !missing(article, textLength(article[DOM_INNER_HTML] || ""))) {
        if (options.trial) options.trial.restoreSelection();
        return { ...result, commentsOmitted: true };
      }
      return { ...result, html, method: "main_content", fallbackReason: reason };
    }
    if (options.trial) options.trial.restoreSelection();
  }
  return result;
}
