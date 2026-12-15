import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "../src/index.js";
import { pageToMarkdown as trial } from "../src/trial.js";

function fixture(attributes = "", extra = "") {
  const body = "Finch is a very long story about how tiny birds build nests in trees. ".repeat(12);
  return parseHTML('<html><head><title>简介 | Finch</title></head><body><main style="position:relative">' +
    '<h1>简介</h1><h2 ' + attributes + '>什么是 Finch？</h2>' + extra + '<p>' + body + '</p></main></body></html>').document;
}

test("the first section can survive a demoted title and a missing heading", () => {
  const doc = fixture();
  const { markdown } = pageToMarkdown(doc);
  assert.match(markdown, /^# 简介\n\n## 什么是 Finch？\n\nFinch/);
  assert.equal(trial(doc, { diagnostics: "trial" }).markdown, markdown);
  const custom = pageToMarkdown(doc, { extract: () => ({
    method: "readability", html: "<h2>简介</h2>" + doc.querySelector("p").outerHTML,
  }) });
  assert.doesNotMatch(custom.markdown, /什么是/);
});

test("hidden or unrelated headings cannot replace an opening title", () => {
  for (const doc of [fixture("hidden"), fixture('style="display:none"'), fixture("", "<p hidden>Different text</p>")]) {
    assert.doesNotMatch(pageToMarkdown(doc).markdown, /什么是/);
  }
});
