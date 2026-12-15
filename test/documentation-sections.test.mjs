import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const prose = "<p>" + "Document authors can identify the columns associated with each reading. ".repeat(12) + "</p>";
const example = '<section class="example" id="example-2-column-headers"><h3>Example 2: Column headers</h3>' +
  '<pre><code class="language-html">&lt;td headers="amount"&gt;42&lt;/td&gt;</code></pre></section>';
const related = '<section id="related"><h2>Related techniques</h2><ul>' +
  '<li><a href="./A12">A12: Label the rows</a></li><li><a href="./A24">A24: Add a caption</a></li></ul></section>';
const input = body => parseHTML("<html><head><title>Data tables</title></head><body><main>" +
  prose.repeat(2) + body + prose + "</main></body></html>").document;
const options = { url: "https://guide.example/tables/A10" };

test("a chapter title wins over book navigation when both agree with the document title", () => {
  const book = title => parseHTML('<html><head><title>' + title + '</title></head><body>' +
    '<div id="mdbook-help-container"><div id="mdbook-help-popup"><h2>Shortcut help</h2>' +
    '<p>Press <kbd>A</kbd> for shortcuts</p></div></div>' +
    '<nav><h1 class="menu-title">A handbook</h1></nav>' +
    '<div id="mdbook-content"><main><h2 id="values"><a class="header" href="#values">' +
    'Using <code>Value&lt;T&gt;</code></a></h2>' + prose.repeat(2) +
    '<h3>Keys</h3><p>Press <kbd>C</kbd> for examples</p></main></div></body></html>').document;
  const doc = book("Using Value&lt;T&gt; - A handbook");
  const before = doc.toString();
  const { markdown, metadata } = pageToMarkdown(doc, options);
  assert.equal(metadata.headline, "Using Value<T>");
  assert.ok(markdown.startsWith("# Using `Value<T>`\n"));
  assert.doesNotMatch(markdown, /Shortcut help|## Using/);
  assert.match(markdown, /for examples/);
  assert.equal(markdown, trial(doc, { ...options, diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
  assert.notEqual(pageToMarkdown(book("Other chapter - A handbook"), options).metadata.headline, "Using Value<T>");
});

test("annotated references and their applicability survive in a dense introductory box", () => {
  const block = '<section><h2>Requirements</h2><div><p>See these rules:</p><ul>' +
    '<li><a href="./A13">A13: Supply a full label for the current value</a> (<strong>Required</strong>)</li>' +
    '<li><a href="./A15">A15: Keep every date and time readable</a> (<strong>Optional</strong>)</li>' +
    '</ul><p>Applies to <code>time</code> elements.</p></div></section>';
  const doc = input(block);
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc, options);
  assert.match(markdown, /guide\.example\/tables\/A13/);
  assert.match(markdown, /guide\.example\/tables\/A15/);
  assert.match(markdown, /Applies to `time` elements/);
  assert.equal(markdown, trial(doc, { ...options, diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
  assert.doesNotMatch(pageToMarkdown(input(block.replace("<div>", "<div hidden>")), options).markdown, /A13/);
});

test("code examples about headers survive with their numbered cross-references", () => {
  const doc = input(example + related);
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc, options);
  assert.match(markdown, /### Example 2: Column headers\n\n```html\n<td headers="amount">42<\/td>\n```/);
  assert.match(markdown, /## Related techniques/);
  assert.match(markdown, /\[A12: Label the rows\]\(https:\/\/guide\.example\/tables\/A12\)/);
  assert.match(markdown, /\[A24: Add a caption\]\(https:\/\/guide\.example\/tables\/A24\)/);
  assert.equal(markdown, trial(doc, { ...options, diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
});

test("a related-controls example can introduce the code with one paragraph", () => {
  const block = '<section class="example" id="example-3-related-controls">' +
    '<h3>Example 3: Related controls</h3><p>Group the fields.</p>' +
    '<pre><code>&lt;fieldset&gt;</code></pre></section>';
  const doc = input(block);
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc, options);
  assert.match(markdown, /Related controls[\s\S]*Group the fields[\s\S]*<fieldset>/);
  assert.equal(markdown, trial(doc, { ...options, diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
  for (const other of [block.replace("<p>", "<p>More</p><p>"), block.replace("example-3-", "other-"),
    block.replace('class="example"', 'class="links"')]) {
    assert.doesNotMatch(pageToMarkdown(input(other), options).markdown, /<fieldset>/);
  }
});

test("unmatched site headers and related cards remain outside the article", () => {
  for (const body of [
    example.replace("example-2-column-headers", "site-header"),
    example.replace("<section", "<section hidden"),
    example.replace("<section", '<section aria-hidden="true"'),
    related.replace("A12:", "A99:"),
    related.replace("A12:", "Recommended:"),
    related.replace("<ul>", "<ul><li>Sponsored</li>"),
  ]) {
    assert.doesNotMatch(pageToMarkdown(input(body), options).markdown, /Column headers|Label the rows|Add a caption/);
  }
});
