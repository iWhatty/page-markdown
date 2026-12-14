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

test("complementary fields in separate offers never become a synthetic purchase", () => {
  for (const boundary of ['itemtype="https://schema.org/Offer"', 'itemprop="offers"', 'data-variant-id="x"']) {
    const doc = fixture('<div ' + boundary + '><span class="sku">F-42</span></div>' +
      '<div ' + boundary.replace('"x"', '"y"') + '><span class="price">$18</span></div>');
    const { markdown } = pageToMarkdown(doc, { url });
    assert.match(markdown, /Build a sensor/);
    assert.doesNotMatch(markdown, /F-42|\$18/);
  }
});

test("a labeled SKU table and purchase stock stay separate from accessories and related products", () => {
  const form = '<form data-cart-item-add><div><span class="price">$5</span>In stock</div>' +
    '<div class="form-field--increments">Quantity</div><div><span>OUT OF STOCK</span></div></form>';
  const view = '<div class="productView sidebar"><section><div class="productView-product">' +
    '<h1>Finch</h1><span class="price">$18</span><table><tr><td>SKU:</td>' +
    '<td data-product-sku>F-42</td></tr></table></div></section>' +
    '<section class="productView-options">' + form + '</section>' +
    '<div class="related"><span class="price">$27</span></div></div>';
  const capture = content => pageToMarkdown(parseHTML("<html><body>" + content + description +
    "</body></html>").document, { url }).markdown;
  const result = capture(view);
  assert.match(result, /SKU: F-42\n\nPrice: \$18\n\nAvailability: OUT OF STOCK/);
  assert.doesNotMatch(result, /\$5|\$27/);
  assert.doesNotMatch(capture(view.replace("SKU:", "Model:")), /SKU: F-42/);
  for (const other of [form + form, form.replace("<span>OUT", "<span hidden>OUT"),
    form.replace("OUT OF STOCK", "Case is in stock")]) {
    assert.doesNotMatch(capture(view.replace(form, other)), /Availability:/);
  }
});

test("a customer review cannot supply the product byline", () => {
  const doc = fixture(offer);
  doc.querySelector("article").insertAdjacentHTML("afterbegin", '<p class="productReview-author">Posted by Buyer</p>');
  assert.equal(pageToMarkdown(doc, { url }).metadata.byline, undefined);
  doc.querySelector("p").className = "author";
  assert.equal(pageToMarkdown(doc, { url }).metadata.byline, "Posted by Buyer");
});

test("offer recovery follows a changing variant only once its visible fields settle", () => {
  const doc = fixture('<div aria-busy="true">Reviews loading</div><div data-variant-id="a">' + offer + '</div>' +
    '<div data-variant-id="b" hidden><div itemprop="offers">' +
    '<span class="sku">F-43</span><span class="price">$24</span></div></div>');
  const [first, second] = doc.querySelectorAll("[data-variant-id]");
  const capture = () => pageToMarkdown(doc, { url }).markdown;
  assert.match(capture(), /SKU: F-42\n\nPrice: \$18/);
  second.removeAttribute("hidden");
  first.setAttribute("hidden", "");
  second.setAttribute("aria-busy", "true");
  assert.doesNotMatch(capture(), /F-42|F-43|\$18|\$24/);
  second.setAttribute("aria-busy", "false");
  const settled = capture();
  assert.match(settled, /SKU: F-43\n\nPrice: \$24/);
  assert.doesNotMatch(settled, /F-42|\$18|In stock/);
});
