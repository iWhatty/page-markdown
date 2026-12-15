import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";

const title = "Work of the moment";
const prose = "<p>" + "An opening statement, some context and more detail. ".repeat(15) + "</p>";
function page(body, meta = "") {
  return parseHTML("<html><head><title>" + title + "</title>" + meta + "</head><body>" + body + "</body></html>").document;
}
function article(info, meta) {
  return page("<article><header>" + info + "<h1>" + title + "</h1></header><div>" + prose.repeat(6) + "</div></article>", meta);
}

test("a localized title timestamp stays separate from reading time and publication metadata", () => {
  const date = "12 تشرين الأول/أكتوبر 2023";
  const capture = label => pageToMarkdown(page('<header><h1>' + title +
    '</h1><div class="date">' + label + '<div>5 minutes</div></div></header><article>' + prose.repeat(5) + '</article>'));
  const stamp = '<span class="timestamp">' + date.replace(" الأول", "&nbsp;الأول") + '</span>';
  const result = capture(stamp);
  assert.ok(result.markdown.includes(date));
  assert.doesNotMatch(result.markdown, /5 minutes/);
  assert.equal(result.metadata.published, "");
  assert.equal(result.metadata.byline, undefined);
  for (const bad of [stamp + stamp, stamp.replace("<span", "<span hidden"), stamp.replace("2023", "soon")]) {
    assert.doesNotMatch(capture(bad).markdown, /تشرين/);
  }
});

test("a dropped article header supplies the visible byline and publication date", () => {
  const doc = article('<span class="author">Ada [Example]</span>' +
    '<time class="published" datetime="2024-02-01">February 1</time>' +
    '<time class="updated" datetime="2025-03-02">March 2</time>');
  const { markdown, metadata } = pageToMarkdown(doc);
  assert.equal(metadata.author, "Ada [Example]");
  assert.equal(metadata.byline, metadata.author);
  assert.equal(metadata.published, "2024-02-01");
  assert.ok(markdown.startsWith("# Work of the moment\n\nBy Ada \\[Example\\] (February 1)\n\n"));
  assert.doesNotMatch(markdown, /March 2/);
  const untitled = pageToMarkdown(doc, { includeTitle: false });
  assert.equal(untitled.metadata.author, metadata.author);
  assert.doesNotMatch(untitled.markdown, /Ada|February/);
});

test("structured metadata takes priority, and hidden or ambiguous names are not promoted", () => {
  const doc = article('<span class="author">Ada Example</span>', '<meta name="author" content="A. Example">');
  assert.equal(pageToMarkdown(doc).metadata.author, "A. Example");
  for (const info of [
    '<div hidden><span class="author">Hidden</span></div>',
    '<span class="author">Public<span style="display:none">Hidden</span></span>',
    '<span class="author">First</span><span class="author">Second</span>',
  ]) {
    const result = pageToMarkdown(article(info));
    assert.equal(result.metadata.author, "");
    assert.doesNotMatch(result.markdown, /^By /m);
  }
});

test("an opening article date and adjacent linked author supply a single credit", () => {
  const stamp = '<p class="date">12 April 2024</p>';
  const name = '<a href="/bio" rel="author">Sal Example</a>';
  const group = '<div class="author"><p>' + name + '</p></div>';
  function capture(info) {
    return pageToMarkdown(page('<article><h1>' + title + '</h1>' + info +
      '<div>' + prose.repeat(6) + '</div></article>'));
  }
  const result = capture(stamp + '<div>' + group + '</div>');
  assert.equal(result.metadata.author, "Sal Example");
  assert.equal(result.metadata.published, "12 April 2024");
  for (const text of ["Sal Example", "12 April 2024"]) assert.equal(result.markdown.split(text).length, 2);
  for (const info of [
    stamp + '<div>' + group + group + '</div>',
    stamp + '<div>' + group.replace(name, name + name) + '</div>',
    stamp + '<div hidden>' + group + '</div>',
    stamp + '<div>' + group.replace(name, '<aside>' + name + '</aside>') + '</div>',
    stamp + '<p>Body</p><div>' + group + '</div>',
    stamp.replace("12 April", "Updated 12 April") + '<div>' + group + '</div>',
  ]) {
    assert.equal(capture(info).metadata.author, "");
  }
});

test("a print title page restores the subtitle, author and year only when dropped", () => {
  const header = "<h1>" + title + "</h1><h3>Our subtitle</h3><h2>By Four Authors</h2><h3>1776</h3><hr>";
  for (const body of [prose, prose.repeat(6)]) {
    const { metadata, markdown } = pageToMarkdown(page(header + "<div>" + body + "</div>"));
    assert.equal(metadata.author, "Four Authors");
    assert.equal(metadata.published, "1776");
    for (const text of ["Our subtitle", "By Four Authors", "1776"]) assert.equal(markdown.split(text).length, 2);
  }
  const noYear = pageToMarkdown(page("<h1>" + title + "</h1><h2>By design</h2>" + prose));
  assert.equal(noYear.metadata.author, "");
});

test("main content keeps descriptive step links while dropping menus, pagers and fragment indexes", () => {
  const steps = Array.from({ length: 6 }, (_, i) =>
    '<dt><a href="/step-' + i + '">Step ' + i + "</a></dt><dd>" +
    "Follow these steps and specific instructions. ".repeat(7) + "</dd>").join("");
  const doc = page("<main><article>" + prose.repeat(4) + "</article>" +
    '<nav><h2>Guides</h2><dl>' + steps + '</dl><a href="/menu">Menu</a></nav>' +
    '<nav><h2>Contents</h2><dl>' + steps.replaceAll("/step-", "#part-") + '</dl></nav>' +
    '<nav><a href="/next">Next</a></nav></main>');
  const result = pageToMarkdown(doc, { minExtractShare: 1 });
  assert.equal(result.extraction.method, "main_content");
  assert.equal(result.markdown.match(/\[Step \d\]\(\/step-\d\)/g)?.length, 6);
  assert.match(result.markdown, /specific instructions/);
  assert.doesNotMatch(result.markdown, /Menu|Next|#part-/);
});
