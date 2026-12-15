import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { extractContent } from "../src/index.js";

const paragraph = "<p>" + "Each example has a name and an explanation, followed by the next step. ".repeat(16) + "</p>";

function fixture(rest = "") {
  const { document } = parseHTML("<html><head><title>Examples</title></head><body><main><article>" +
    paragraph + paragraph + "</article>" + rest + "</main></body></html>");
  const main = document.querySelector("main");
  const original = main.cloneNode;
  let count = 0;
  main.cloneNode = function (deep) {
    count++;
    return original.call(this, deep);
  };
  return { document, copies: () => count };
}

test("a covered article skips the redundant fallback copy", () => {
  const { document, copies } = fixture();
  const before = document.toString();
  const article = extractContent(document);
  assert.equal(article.method, "readability");
  assert.ok(article.html.includes("Each example"));
  assert.equal(copies(), 0);
  assert.equal(document.toString(), before);
});

test("poor coverage still builds a pruned fallback, including entity-rich content", () => {
  const { document, copies } = fixture('<div class="sidebar"><p>' + "&amp;".repeat(2000) + "</p></div>");
  const before = document.toString();
  const article = extractContent(document);
  assert.equal(article.method, "main_content");
  assert.equal(article.fallbackReason, "extracted_small_share_of_page");
  assert.equal(copies(), 1);
  assert.equal(document.toString(), before);
});
