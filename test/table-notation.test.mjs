import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { htmlToMarkdown, pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

test("a table symbol styled as a heading keeps its signed power of ten", () => {
  const html = "<table><tr><th>Name</th><th>Symbol</th><th>Factor</th></tr>" +
    "<tr><td>nano</td><td>  <h4>n</h4> </td><td>10<sup>–9</sup></td></tr>" +
    "<tr><td>mega</td><td><h3>M</h3></td><td>10<sup>6</sup></td></tr></table>";
  const expected = "| Name | Symbol | Factor |\n| --- | --- | --- |\n| nano | n | 10⁻⁹ |\n| mega | M | 10⁶ |";
  const doc = parseHTML("<html><head></head><body>" + html + "</body></html>").document;
  const options = { extract: "full" };
  assert.equal(htmlToMarkdown(html), expected);
  assert.equal(pageToMarkdown(doc, options).markdown, expected);
  assert.equal(trial(doc, { ...options, diagnostics: "trial" }).markdown, expected);
});

test("a variable exponent on a numeric base stays distinct from multiplication", () => {
  const html = "<table><tr><th>10<sup>n</sup></th><th>Unit</th></tr><tr><td>10<sup>3</sup></td><td>km</td></tr></table>";
  assert.equal(htmlToMarkdown(html), "| 10ⁿ | Unit |\n| --- | --- |\n| 10³ | km |");
  assert.equal(htmlToMarkdown('10<sup><span style="font-style:italic">n</span></sup>'), "10ⁿ");
  assert.equal(htmlToMarkdown('10<sup><a href="/note">n</a></sup>'), "10[n](/note)");
  assert.equal(htmlToMarkdown("<p>Note<sup>n</sup> 10<sub>n</sub> 10n</p>"), "Noten 10n 10n");
});

test("heading text, dashes in ranges and nonnumeric annotations remain ordinary text", () => {
  const html = "<h4>Notes</h4><table><tr><th>A</th><th>B</th></tr>" +
    "<tr><td>#### literal</td><td>10<sup>2–3</sup></td></tr>" +
    "<tr><td><h4>First</h4>After</td><td>word<sup>–2</sup></td></tr></table>";
  const md = htmlToMarkdown(html);
  assert.match(md, /^#### Notes/);
  assert.match(md, /#### literal/);
  assert.match(md, /102–3/);
  assert.match(md, /First.*After/);
  assert.match(md, /word–2/);
});
