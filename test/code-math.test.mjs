import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

function capture(body) {
  const doc = parseHTML("<html><head></head><body>" + body + "</body></html>").document;
  const before = doc.body.innerHTML;
  const { markdown } = pageToMarkdown(doc, { extract: "full" });
  assert.equal(trial(doc, { extract: "full", diagnostics: "trial" }).markdown, markdown);
  assert.equal(doc.body.innerHTML, before);
  return markdown;
}

test("uninitialized playgrounds keep indentation, literal Markdown and language", () => {
  const code = 'fun main() {\n    println("a * b")\n\n    // [link](url)\n}';
  const markdown = capture('<div class="code-block" data-lang="Kotlin">' + code + '</div>');
  assert.equal(markdown, "```kotlin\n" + code + "\n```");
});

test("cards, malformed labels and nested pre blocks do not gain extra fences", () => {
  const markdown = capture('<div class="code-block" data-lang="kotlin"><p>Learn <b>here</b></p></div>'
    + '<div class="code-block" data-lang="bad label">Sample</div>'
    + '<div class="code-block" data-language="js"><pre>log(1)</pre></div>');
  assert.match(markdown, /Learn \*\*here\*\*/);
  assert.match(markdown, /Sample/);
  assert.deepEqual(markdown.match(/```.*/g), ["```js", "```"]);
});

test("numeric scripts stay distinct from baseline digits and linked references", () => {
  const markdown = capture('<p>x<sup>2 </sup> + y<sup>-10</sup>, H<sub>2</sub>O <sup><a href="#ref">1</a></sup></p>');
  assert.equal(markdown, "x² \\+ y⁻¹⁰, H₂O [1](#ref)");
});

test("group both sides of stacked fractions including paragraph-wrapped denominators", () => {
  const pair = '<u>1 + x<sup>2</sup></u><em>2a</em>';
  assert.equal(htmlToMarkdown('<span class="f">' + pair + '</span>'), "(1 + x²) / (2a)");
  assert.equal(capture('<div class="fraction"><u>1 + x<sup>2</sup></u><p><em>2a</em></p></div>'), "(1 + x²) / (2a)");
  assert.doesNotMatch(htmlToMarkdown('<span>' + pair + '</span>'), / \/ /);
  assert.doesNotMatch(htmlToMarkdown('<span class="f">prose' + pair + '</span>'), / \/ /);
});

test("isolated TeX preserves commands and subscripts without unescaping mixed Markdown", () => {
  const formula = "\\frac{x_{1}}{\\sqrt{2}}";
  for (const expression of ["\\( " + formula + " \\)", "\\[" + formula + "\\]"]) {
    assert.equal(capture("<p>" + expression + "</p>"), "$$\n" + formula + "\n$$");
  }
  for (const text of ["\\(x\\) and \\(y\\)", "\\([link](url)\\)", "\\(&lt;tag&gt;\\)", "\\(x$$y\\)"]) {
    assert.doesNotMatch(htmlToMarkdown("<p>" + text + "</p>"), /^\$\$/);
  }
  assert.match(capture("<pre>\\(x\\)</pre>"), /```\n\\\(x\\\)\n```/);
});
