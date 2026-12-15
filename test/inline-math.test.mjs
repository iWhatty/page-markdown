import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

test("copy inline TeX without unescaping surrounding Markdown or reformatting code", () => {
  const tex = "\\frac{x_1}{\\sqrt{2}}";
  const body = "<p>Compare *raw* \\(" + tex + "\\) and <em>then</em> \\(y^2 + 3\\).</p>";
  const doc = parseHTML("<html><head></head><body>" + body + "</body></html>").document;
  const before = doc.toString();
  const expected = "Compare \\*raw\\* " + "\x60" + tex + "\x60 and _then_ \x60y^2 + 3\x60.";
  const options = { extract: "full" };
  assert.equal(pageToMarkdown(doc, options).markdown, expected);
  assert.equal(trial(doc, { ...options, diagnostics: "trial" }).markdown, expected);
  assert.equal(doc.toString(), before);
  assert.equal(htmlToMarkdown("<code>\\(x_1\\)</code>"), "\x60\\(x_1\\)\x60");
});

test("unsupported and malformed inline delimiters do not activate math conversion", () => {
  for (const tex of ["[link](url)", "\\href{file}{x}", "x | y", "a $ b", "plain prose", "a".repeat(520)]) {
    assert.doesNotMatch(htmlToMarkdown("<p>See \\(" + tex + "\\).</p>"), /\x60/);
  }
  assert.doesNotMatch(htmlToMarkdown("<p>See \\\\(x_1\\\\).</p>"), /\x60/);
});

test("plain MathML fractions preserve their operands without guessing at alternate structures", () => {
  const fraction = "<mfrac><mi>x</mi><mn>12</mn></mfrac>";
  assert.equal(htmlToMarkdown("<p>Ratio <math>" + fraction + "</math>.</p>"), "Ratio \x60\\frac{x}{12}\x60.");
  assert.equal(htmlToMarkdown("<math><mrow>" + fraction + "</mrow></math>"), "\x60\\frac{x}{12}\x60");
  for (const other of [
    fraction.replace("mfrac>", 'mfrac linethickness="0">'),
    fraction.replace("x", "x\x60y"),
    fraction.replace("12", "12 | 2"),
    fraction.replace("<mi>", "<mi hidden>"),
    fraction + "<mi>y</mi>",
    fraction.replace("12", "<mi>y</mi>"),
  ]) assert.doesNotMatch(htmlToMarkdown("<math>" + other + "</math>"), /\\frac/);
});
