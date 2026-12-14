import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { recoverProduct } from "../src/product.js";

const url = "https://example.com/boards";
const offer = '<span class="sku">SKU: F-42</span><span class="price">$18</span><div class="stock">In stock</div>';
const description = "<article><p>" + "Build a sensor with this low-power board. It has five output pins and works with most USB cables. ".repeat(8) + "</p></article>";

function fixture(content) {
  return parseHTML('<html><head></head><body><div class="product-info sidebar"><h1>Buy Finch</h1>' + content + "</div>" + description + "</body></html>").document;
}

test("recover one offer with quantity tiers before the long description", () => {
  const discounts = "<table><tr><th>Qty</th><th>Unit price</th></tr><tr><td>1-9</td><td>$18</td></tr><tr><td>10+</td><td>$15</td></tr></table>";
  const doc = fixture(offer + discounts + discounts + '<aside><span class="price">$200</span></aside>');
  const before = doc.toString();
  const result = pageToMarkdown(doc, { url });
  assert.equal(result.extraction.method, "readability");
  assert.match(result.markdown, /SKU: F-42\n\nPrice: \$18\n\nAvailability: In stock/);
  assert.match(result.markdown, /\| 10\+ \| \$15 \|[\s\S]+Build a sensor/);
  assert.equal(result.markdown.match(/\$15/g).length, 1);
  assert.doesNotMatch(result.markdown, /\$200/);
  assert.equal(doc.toString(), before);
  assert.doesNotMatch(pageToMarkdown(doc, { url, extract: "full" }).markdown, /Availability:/);
  assert.doesNotMatch(pageToMarkdown(doc, { url, extract: () => ({ html: description, method: "readability" }) }).markdown, /F-42/);
});

test("conflicts, unrelated cards and hidden offers never supply missing fields", () => {
  for (const content of [
    offer + '<div class="sku">F-43</div>',
    offer + '<div class="price">$15</div>',
    '<div class="sku">F-42</div><div class="product-card"><div class="price">$18</div></div>',
    '<div class="price">$18</div><div itemtype="https://schema.org/Product"><div class="sku">F-42</div></div>',
    '<div style="display:none">' + offer + '</div>',
    '<div aria-hidden="true">' + offer + '</div>',
    '<h1>Another model</h1>' + offer,
  ]) assert.equal(recoverProduct(fixture(content), description, url), description);
  assert.equal(recoverProduct(fixture(offer), "<p>F-42 $18 In stock</p>", url), "<p>F-42 $18 In stock</p>");
});

test("descriptive choices retain their own URLs and respect the output mode", () => {
  const choices = '<div class="product-options"><a href="/a">Finch, 8GB</a><a href="/b">Finch, 16GB</a></div>';
  const doc = fixture(choices);
  const { markdown } = pageToMarkdown(doc, { url });
  assert.match(markdown, /\[Finch, 8GB\]\(https:\/\/example\.com\/a\)/);
  assert.match(markdown, /\[Finch, 16GB\]\(https:\/\/example\.com\/b\)/);
  assert.doesNotMatch(pageToMarkdown(doc, { url, mode: "no_links" }).markdown, /example\.com/);
  for (const other of [choices.replace("Finch, 16GB", "Swan, 16GB"), choices.replace("/b", "https://other.test/b")]) {
    assert.equal(recoverProduct(fixture(other), description, url), description);
  }
});
