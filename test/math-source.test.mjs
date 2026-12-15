import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

const display = tex => '<math class="ltx_Math" display="block" alttext="' + tex + '"><mfrac><mi>a</mi><mi>b</mi></mfrac></math>';
const annotation = tex => '<annotation encoding="application/x-tex">' + tex + '</annotation>';
const semantic = inner => '<math><semantics><mrow>x</mrow>' + inner + '</semantics></math>';

test("display fraction and explicit TeX annotations yield literal commands once", () => {
  const formula = "\\frac{a}{b}";
  const body = "<table><tr><td>1</td><td>" + display("\\frac{a}%\n{b}") + "</td></tr></table>" +
    "<p>" + semantic(annotation("\\rule{1pt}{2pt}")) + "</p>";
  const doc = parseHTML("<html><head></head><body>" + body + "</body></html>").document;
  const before = doc.toString();
  const { markdown } = pageToMarkdown(doc, { extract: "full" });
  assert.ok(markdown.includes("`" + formula + "`"));
  assert.ok(markdown.includes("`\\rule{1pt}{2pt}`"));
  assert.equal(markdown, trial(doc, { extract: "full", diagnostics: "trial" }).markdown);
  assert.equal(doc.toString(), before);
});

test("ambiguous annotations, prose and unsafe delimiters stay on the ordinary path", () => {
  for (const source of ["hidden prose", "\\foo`", "\\foo|x", "\\foo[link](x)", "\\foo" + "x".repeat(2048)]) {
    assert.equal(htmlToMarkdown(display(source)), "ab");
  }
  assert.doesNotMatch(htmlToMarkdown(semantic(annotation("\\alpha") + annotation("\\beta"))), /`/);
  assert.doesNotMatch(htmlToMarkdown(semantic(annotation("<b>\\alpha</b>"))), /`/);
});

test("only isolated marked arithmetic preserves its TeX display operators", () => {
  const expression = "X \\cdot (Y \\cdot Z)";
  const div = body => '<div class="arithmatex">$$' + body + '$$</div>';
  assert.equal(htmlToMarkdown(div(expression)), "$$\n" + expression + "\n$$");
  assert.equal(htmlToMarkdown("<p>$$" + expression + "$$</p>"), "$$\n" + expression + "\n$$");
  for (const html of [div(expression + " \\href{x}{y}"), div(expression + "<b>text</b>"), "<p>Example $$" + expression + "$$</p>"]) {
    assert.doesNotMatch(htmlToMarkdown(html), /^\$\$\n/);
  }
});
