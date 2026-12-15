import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { extractContent } from "../src/index.js";

test("minimum extraction length keeps exactly one separator between words", () => {
  const { document } = parseHTML("<html><body><p>Fallback</p></body></html>");
  for (const [html, length] of [
    ["  <p>one</p><p>two</p>  ", 7],
    ["a \t \n<br> <em>\u00a0b</em>", 3],
    ["<p>&amp;</p>", 5],
    ["\ufeff\u{1f33f}\u2028\u2003\u03b1", 4],
    ["0 < 1", 5],
    ["a <i><< unfinished", 15],
  ]) {
    const extract = () => ({ html, method: "custom" });
    assert.equal(extractContent(document, { extract, minExtractChars: length }).html, html);
    assert.equal(extractContent(document, { extract, minExtractChars: length + 1 }).method, "full_page");
  }
});

test("a menu inside the article does not require a full main text read", () => {
  const { document } = parseHTML("<html><body><main><nav>Next</nav><article><p>" +
    "A descriptive example, with some additional detail. ".repeat(30) +
    "</p></article></main></body></html>");
  const main = document.querySelector("main");
  Object.defineProperty(main, "textContent", {
    get() { assert.fail("redundant menu text scan"); },
  });
  assert.equal(extractContent(document).method, "readability");
});
