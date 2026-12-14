import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { pageToMarkdown } from "page-markdown";
import { pageToMarkdown as trial } from "page-markdown/trial";

const url = "https://example.org/questions";
const parent = index => `<a href="#r${index}">parent</a>`;
function discussion(controls, asArticle = false) {
  const opening = "<table><tr><td><h1>What makes a good tutorial?</h1></td></tr><tr><td>" +
    "<p>Explain your starting point. Show each step and give readers a complete working example.</p>".repeat(asArticle ? 6 : 4) +
    "</td></tr></table>";
  const rows = controls.map((control, i) => `<tr id="r${i}"><td>
    <a href="/writer/${i}">Writer ${i}</a> <a href="#r${(i + 1) % controls.length}">next</a> ${control}
    <div class="comment"><p>Reply ${i}. ${"An independent reader can check each step against the expected output. ".repeat(5)}</p>
      <p><a href="/sample/${i}">Sample ${i}</a></p></div>
    </td></tr>`);
  return parseHTML(`<html><head><title>Tutorials</title></head><body>
    ${asArticle ? "<article>" + opening + "</article>" : opening}
    <table class="comments">${rows.join("")}</table></body></html>`).document;
}

function levels(markdown) {
  return [...markdown.matchAll(/^( *)- +\[Writer (\d+)\]/gm)]
    .map(([, space, index]) => [Number(index), space.length / 4]);
}

test("linked replies keep explicit parentage, authors and references without changing source order", () => {
  const doc = discussion(["", parent(0), parent(1), parent(1), parent(0), "", parent(5), parent(6)]);
  const before = doc.toString();
  const { markdown, extraction } = pageToMarkdown(doc, { url });
  assert.equal(extraction.fallbackReason, "extracted_partial_discussion");
  assert.deepEqual(levels(markdown), [[0,0], [1,1], [2,2], [3,2], [4,1], [5,0], [6,1], [7,2]]);
  for (let i = 0; i < 8; i++) {
    assert.ok(markdown.includes(`[Sample ${i}](https://example.org/sample/${i})`));
  }
  assert.equal(trial(doc, { url, diagnostics: "trial" }).markdown, markdown);
  assert.equal(doc.toString(), before);
});

test("self, conflicting, future, stale and inline parent links do not reparent an answer", () => {
  const doc = discussion(["", parent(0), parent(2), parent(0), parent(6), parent(4) + parent(3), "", parent(6)]);
  doc.querySelector("#r6 .comment").insertAdjacentHTML("beforeend", parent(5));
  const { markdown } = pageToMarkdown(doc, { url });
  assert.deepEqual(levels(markdown), [[0,0], [1,1], [2,0], [3,0], [4,0], [5,0], [6,0], [7,1]]);
});

test("explicit parent controls alone do not turn article comments into primary content", () => {
  const doc = discussion(["", parent(0), parent(1), parent(1), parent(0), "", parent(5), parent(6)], true);
  assert.doesNotMatch(pageToMarkdown(doc, { url }).markdown, /Writer 0|Reply 0/);
});
