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
