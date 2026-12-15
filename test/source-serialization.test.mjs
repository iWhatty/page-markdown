import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { extractContent } from "../src/index.js";

function fixture(tail = "") {
  const prose = "Names and measurements, followed by detailed explanations. ".repeat(24);
  const { document } = parseHTML("<html><head></head><body><main><article><p>" +
    prose + "</p></article>" + tail + "</main></body></html>");
  const main = document.querySelector("main");
  const html = main.innerHTML;
  let reads = 0;
  Object.defineProperty(main, "innerHTML", { get() { reads++; return html; } });
  const result = extractContent(document);
  return { reads, result };
}

test("a covered article skips serializing the fallback source", () => {
  const { reads, result } = fixture('<p title="x > y">A &amp; B</p><!-- comment -->');
  assert.equal(result.method, "readability");
  assert.equal(reads, 0);
});

test("when coverage is uncertain the serialized comparison still decides", () => {
  const spaces = fixture("<div>" + " ".repeat(8000) + "</div>");
  assert.equal(spaces.reads, 1);
  assert.equal(spaces.result.method, "readability");
  const entities = fixture('<div class="sidebar"><p>' + "&nbsp;".repeat(900) + "</p></div>");
  assert.equal(entities.reads, 1);
  assert.equal(entities.result.fallbackReason, "extracted_small_share_of_page");
});

test("forms with named controls keep the exact fallback comparison", () => {
  const { reads, result } = fixture('<form><input name="nextSibling"></form>');
  assert.equal(reads, 1);
  assert.equal(result.method, "readability");
});
