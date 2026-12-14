import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

function additions(body, options = {}) {
  const doc = parseHTML("<html><head><title>Finch</title></head><body>" + body + "</body></html>").document;
  const ordinary = pageToMarkdown(doc, options);
  assert.equal(ordinary.diagnostics, undefined);
  const result = trial(doc, { ...options, diagnostics: "trial" });
  assert.equal(result.markdown, ordinary.markdown);
  return result.diagnostics.additions;
}

const prose = "<p>" + "This board works with standard connectors and has five output pins. ".repeat(20) + "</p>";
test("credit diagnostics require a restored line, not metadata alone", () => {
  const body = '<article><header><span class="author">Ada Example</span><h1>Finch</h1></header>' + prose.repeat(4) + '</article>';
  assert.equal(additions(body).titleCredit, true);
  assert.equal(additions(body, { includeTitle: false }).titleCredit, undefined);
});

test("product recovery signals enriched HTML without copying values into diagnostics", () => {
  const body = '<div class="product-info sidebar"><h1>Finch</h1><span class="sku">AB123</span><span class="price">$20</span></div><article>' + prose + '</article>';
  const flags = additions(body);
  assert.equal(flags.productDetails, true);
  assert.doesNotMatch(JSON.stringify(flags), /AB123/);
  assert.equal(additions(body, { extract: "full" }).productDetails, undefined);
  assert.equal(additions(body.replace('class="price"', 'class="price" aria-busy="true"')).productDetails, undefined);
});
