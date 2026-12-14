import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";

test("keep a guide's fact check with its explanation and exclude adjacent promos", () => {
  const html = '<html><head><title>Entrance guide</title></head><body><div role="main">' +
    '<aside class="fact-check"><h4>Access changes</h4><p>Use the west entrance after noon.</p></aside>' +
    '<aside class="fact-check promo"><h4>Promoted offer</h4><p>Subscribe today.</p></aside>' +
    '<p>' + "Visitors can enter with a valid pass at the gate. ".repeat(18) + '</p></div></body></html>';
  const { markdown } = pageToMarkdown(parseHTML(html).document);
  assert.match(markdown, /Access changes[\s\S]*Use the west entrance after noon/);
  assert.doesNotMatch(markdown, /Promoted offer|Subscribe today/);
});
